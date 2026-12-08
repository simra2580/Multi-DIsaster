from __future__ import annotations

from datetime import timedelta
from typing import Any, Dict, Optional, Tuple

from fastapi import HTTPException, status
from pymongo.database import Database

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.enums import AccountStatus, UserRole
from app.repositories.token_repo import TokenRepository
from app.repositories.user_repo import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.services.audit_service import AuditService
from app.services.email_service import EmailService
from app.utils.time_utils import ensure_utc, utc_now


def public_user_dict(user: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": user["id"],
        "email": user["email"],
        "full_name": user["full_name"],
        "phone_number": user.get("phone_number"),
        "organization": user.get("organization"),
        "designation": user.get("designation"),
        "role": user["role"],
        "status": user["status"],
        "email_verified": bool(user.get("email_verified", False)),
        "region": user.get("region"),
        "theme_preference": user.get("theme_preference", "dark"),
        "reduced_motion": bool(user.get("reduced_motion", False)),
        "created_at": user["created_at"],
        "updated_at": user.get("updated_at"),
    }


class AuthService:
    def __init__(self, db: Database) -> None:
        self.db = db
        self.settings = get_settings()
        self.users = UserRepository(db)
        self.tokens = TokenRepository(db)
        self.email_svc = EmailService(db)
        self.audit = AuditService(db)

    def register(self, payload: RegisterRequest, ip_address: Optional[str] = None) -> Dict[str, Any]:
        if self.users.find_by_email(payload.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

        now = utc_now()
        # Server-side role rule: never allow self-registration as admin.
        requested_role = UserRole(payload.role)
        if requested_role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator accounts cannot be self-registered.",
            )

        initial_status = (
            AccountStatus.PENDING_VERIFICATION.value
            if self.settings.REQUIRE_EMAIL_VERIFICATION
            else (
                AccountStatus.ACTIVE.value
                if requested_role == UserRole.CITIZEN
                else AccountStatus.PENDING_APPROVAL.value
            )
        )

        user_doc = self.users.insert_one(
            {
                "email": payload.email,
                "full_name": payload.full_name.strip(),
                "phone_number": payload.phone_number,
                "organization": payload.organization.strip() if payload.organization else None,
                "designation": payload.designation.strip(),
                "password_hash": hash_password(payload.password),
                "role": requested_role.value,
                "status": initial_status,
                "email_verified": not self.settings.REQUIRE_EMAIL_VERIFICATION,
                "region": payload.region or "Bengaluru",
                "accepted_terms": True,
                "accepted_terms_at": now,
                "theme_preference": "dark",
                "reduced_motion": False,
                "created_at": now,
                "updated_at": now,
            }
        )

        raw_verify_token = generate_opaque_token(32)
        expires_at = now + timedelta(minutes=self.settings.EMAIL_VERIFICATION_TOKEN_MINUTES)
        self.tokens.store_verification_token(
            user_id=user_doc["id"],
            email=user_doc["email"],
            token_hash=hash_token(raw_verify_token),
            expires_at=expires_at,
        )

        verify_url = f"{self.settings.FRONTEND_BASE_URL.rstrip('/')}/verify-email?token={raw_verify_token}"
        subj, txt, html = self.email_svc.render_verification_email(
            user_doc["full_name"],
            verify_url,
            self.settings.EMAIL_VERIFICATION_TOKEN_MINUTES,
        )
        delivery = self.email_svc.send_email(
            recipient_email=user_doc["email"],
            template_name="email_verification",
            subject=subj,
            text_body=txt,
            html_body=html,
        )

        self.audit.record(
            action="auth.register",
            resource_type="user",
            resource_id=user_doc["id"],
            actor={"id": user_doc["id"], "email": user_doc["email"], "role": user_doc["role"]},
            details={"role": user_doc["role"], "status": initial_status},
            ip_address=ip_address,
        )

        dev_token = (
            raw_verify_token
            if (not self.settings.smtp_configured and self.settings.ENVIRONMENT.lower() in {"development", "test"})
            else None
        )

        msg = (
            "Registration recorded. Please verify your email address before signing in."
            if self.settings.REQUIRE_EMAIL_VERIFICATION
            else "Registration completed."
        )
        if not self.settings.smtp_configured:
            msg += " Note: SMTP is not configured, so no real email was dispatched."

        return {
            "user": public_user_dict(user_doc),
            "message": msg,
            "email_verification_required": self.settings.REQUIRE_EMAIL_VERIFICATION,
            "smtp_configured": self.settings.smtp_configured,
            "email_delivery_status": delivery["delivery_status"],
            "dev_verification_token": dev_token,
        }

    def verify_email(self, raw_token: str, ip_address: Optional[str] = None) -> Dict[str, Any]:
        token_hash = hash_token(raw_token)
        rec = self.tokens.find_verification_token(token_hash)
        if not rec:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or already used verification token.",
            )

        expires_at = ensure_utc(rec["expires_at"])
        if expires_at is None or expires_at < utc_now():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification token has expired. Request a new verification email.",
            )

        user = self.users.find_by_id(rec["user_id"])
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")

        self.tokens.mark_verification_used(token_hash)

        next_status = (
            AccountStatus.ACTIVE.value
            if user["role"] in {UserRole.CITIZEN.value, UserRole.ADMIN.value}
            else AccountStatus.PENDING_APPROVAL.value
        )
        if user["status"] == AccountStatus.ACTIVE.value:
            next_status = AccountStatus.ACTIVE.value

        updated = self.users.update_user(
            user["id"],
            {
                "email_verified": True,
                "email_verified_at": utc_now(),
                "status": next_status,
                "updated_at": utc_now(),
            },
        )
        assert updated is not None

        subj, txt, html = self.email_svc.render_welcome_email(updated["full_name"], updated["role"])
        self.email_svc.send_email(updated["email"], "welcome", subj, txt, html)

        self.audit.record(
            action="auth.email_verified",
            resource_type="user",
            resource_id=updated["id"],
            actor={"id": updated["id"], "email": updated["email"], "role": updated["role"]},
            details={"status": next_status},
            ip_address=ip_address,
        )

        detail_msg = (
            "Email verified and account is active."
            if next_status == AccountStatus.ACTIVE.value
            else "Email verified. Officer account is now pending administrator approval."
        )
        return {"message": detail_msg, "user": public_user_dict(updated)}

    def resend_verification(self, email: str, ip_address: Optional[str] = None) -> Dict[str, Any]:
        user = self.users.find_by_email(email)
        if not user:
            return {
                "message": "If an unverified account exists for this email, a verification token has been prepared.",
                "smtp_configured": self.settings.smtp_configured,
                "dev_verification_token": None,
            }
        if user.get("email_verified"):
            return {
                "message": "This email address is already verified.",
                "smtp_configured": self.settings.smtp_configured,
                "dev_verification_token": None,
            }

        raw_token = generate_opaque_token(32)
        expires_at = utc_now() + timedelta(minutes=self.settings.EMAIL_VERIFICATION_TOKEN_MINUTES)
        self.tokens.store_verification_token(user["id"], user["email"], hash_token(raw_token), expires_at)

        verify_url = f"{self.settings.FRONTEND_BASE_URL.rstrip('/')}/verify-email?token={raw_token}"
        subj, txt, html = self.email_svc.render_verification_email(
            user["full_name"],
            verify_url,
            self.settings.EMAIL_VERIFICATION_TOKEN_MINUTES,
        )
        delivery = self.email_svc.send_email(user["email"], "email_verification_resend", subj, txt, html)

        self.audit.record(
            action="auth.resend_verification",
            resource_type="user",
            resource_id=user["id"],
            actor={"id": user["id"], "email": user["email"], "role": user["role"]},
            ip_address=ip_address,
        )

        dev_token = (
            raw_token
            if (not self.settings.smtp_configured and self.settings.ENVIRONMENT.lower() in {"development", "test"})
            else None
        )
        return {
            "message": f"Verification flow processed ({delivery['delivery_status']}).",
            "smtp_configured": self.settings.smtp_configured,
            "email_delivery_status": delivery["delivery_status"],
            "dev_verification_token": dev_token,
        }

    def login(self, payload: LoginRequest, ip_address: Optional[str] = None) -> Dict[str, Any]:
        user = self.users.find_by_email(payload.email)
        if not user or not verify_password(payload.password, user.get("password_hash", "")):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if self.settings.REQUIRE_EMAIL_VERIFICATION and not user.get("email_verified", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Email verification required before login. Please verify your email address.",
            )

        if user["status"] == AccountStatus.PENDING_APPROVAL.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your officer account is pending administrator approval.",
            )

        if user["status"] in {AccountStatus.DISABLED.value, AccountStatus.SUSPENDED.value}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Account is {user['status']}. Contact an administrator.",
            )

        access_token, expires_sec = create_access_token(user["id"], user["role"], user["email"])
        raw_refresh = generate_opaque_token(40)
        refresh_exp = utc_now() + timedelta(days=self.settings.AUTH_REFRESH_TOKEN_DAYS)
        self.tokens.store_refresh_token(user["id"], hash_token(raw_refresh), refresh_exp)

        self.audit.record(
            action="auth.login",
            resource_type="user",
            resource_id=user["id"],
            actor={"id": user["id"], "email": user["email"], "role": user["role"]},
            ip_address=ip_address,
        )

        return {
            "access_token": access_token,
            "refresh_token": raw_refresh,
            "token_type": "bearer",
            "expires_in_seconds": expires_sec,
            "user": public_user_dict(user),
        }

    def refresh_session(self, raw_refresh: str) -> Dict[str, Any]:
        rec = self.tokens.find_valid_refresh_token(hash_token(raw_refresh))
        if not rec:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or revoked refresh token.",
            )
        exp = ensure_utc(rec["expires_at"])
        if exp is None or exp < utc_now():
            self.tokens.revoke_refresh_token(hash_token(raw_refresh))
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh session expired. Please sign in again.",
            )

        user = self.users.find_by_id(rec["user_id"])
        if not user or user["status"] != AccountStatus.ACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is no longer active.",
            )

        # Rotate refresh token
        self.tokens.revoke_refresh_token(hash_token(raw_refresh))
        new_refresh = generate_opaque_token(40)
        refresh_exp = utc_now() + timedelta(days=self.settings.AUTH_REFRESH_TOKEN_DAYS)
        self.tokens.store_refresh_token(user["id"], hash_token(new_refresh), refresh_exp)

        access_token, expires_sec = create_access_token(user["id"], user["role"], user["email"])
        return {
            "access_token": access_token,
            "refresh_token": new_refresh,
            "token_type": "bearer",
            "expires_in_seconds": expires_sec,
            "user": public_user_dict(user),
        }

    def logout(self, user: Dict[str, Any], raw_refresh: Optional[str] = None, ip_address: Optional[str] = None) -> None:
        if raw_refresh:
            self.tokens.revoke_refresh_token(hash_token(raw_refresh))
        else:
            self.tokens.revoke_all_user_refresh_tokens(user["id"])
        self.audit.record(
            action="auth.logout",
            resource_type="user",
            resource_id=user["id"],
            actor=user,
            ip_address=ip_address,
        )

    def forgot_password(self, email: str, ip_address: Optional[str] = None) -> Dict[str, Any]:
        user = self.users.find_by_email(email)
        if not user:
            return {
                "message": "If an account exists for that email, password reset instructions have been prepared.",
                "smtp_configured": self.settings.smtp_configured,
                "dev_reset_token": None,
            }

        raw_reset = generate_opaque_token(32)
        exp = utc_now() + timedelta(minutes=self.settings.PASSWORD_RESET_TOKEN_MINUTES)
        self.tokens.store_password_reset_token(user["id"], user["email"], hash_token(raw_reset), exp)

        reset_url = f"{self.settings.FRONTEND_BASE_URL.rstrip('/')}/reset-password?token={raw_reset}"
        subj, txt, html = self.email_svc.render_password_reset_email(
            user["full_name"],
            reset_url,
            self.settings.PASSWORD_RESET_TOKEN_MINUTES,
        )
        delivery = self.email_svc.send_email(user["email"], "password_reset", subj, txt, html)

        self.audit.record(
            action="auth.forgot_password",
            resource_type="user",
            resource_id=user["id"],
            actor={"id": user["id"], "email": user["email"], "role": user["role"]},
            ip_address=ip_address,
        )

        dev_token = (
            raw_reset
            if (not self.settings.smtp_configured and self.settings.ENVIRONMENT.lower() in {"development", "test"})
            else None
        )
        return {
            "message": f"Password reset processed ({delivery['delivery_status']}).",
            "smtp_configured": self.settings.smtp_configured,
            "email_delivery_status": delivery["delivery_status"],
            "dev_reset_token": dev_token,
        }

    def reset_password(self, payload: ResetPasswordRequest, ip_address: Optional[str] = None) -> Dict[str, Any]:
        token_hash = hash_token(payload.token)
        rec = self.tokens.find_password_reset_token(token_hash)
        if not rec:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or already used password reset token.",
            )

        exp = ensure_utc(rec["expires_at"])
        if exp is None or exp < utc_now():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password reset token has expired.",
            )

        user = self.users.find_by_id(rec["user_id"])
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")

        self.tokens.mark_password_reset_used(token_hash)
        self.users.update_user(
            user["id"],
            {"password_hash": hash_password(payload.new_password), "updated_at": utc_now()},
        )
        self.tokens.revoke_all_user_refresh_tokens(user["id"])

        subj, txt, html = self.email_svc.render_password_changed_email(user["full_name"])
        self.email_svc.send_email(user["email"], "password_changed", subj, txt, html)

        self.audit.record(
            action="auth.password_reset",
            resource_type="user",
            resource_id=user["id"],
            actor={"id": user["id"], "email": user["email"], "role": user["role"]},
            ip_address=ip_address,
        )

        return {"message": "Password reset successfully. Sign in with your new password."}

    def change_password(
        self,
        user: Dict[str, Any],
        payload: ChangePasswordRequest,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not verify_password(payload.current_password, user.get("password_hash", "")):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect.",
            )

        self.users.update_user(
            user["id"],
            {"password_hash": hash_password(payload.new_password), "updated_at": utc_now()},
        )
        self.tokens.revoke_all_user_refresh_tokens(user["id"])

        subj, txt, html = self.email_svc.render_password_changed_email(user["full_name"])
        self.email_svc.send_email(user["email"], "password_changed", subj, txt, html)

        self.audit.record(
            action="auth.password_changed",
            resource_type="user",
            resource_id=user["id"],
            actor=user,
            ip_address=ip_address,
        )
        return {"message": "Password changed and active sessions revoked."}
