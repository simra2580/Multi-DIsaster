from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import (
    get_current_active_verified_user,
    get_current_user,
    require_roles,
)
from app.core.security import enforce_auth_rate_limit
from app.models.enums import AccountStatus, UserRole
from app.repositories.user_repo import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshTokenRequest,
    RegisterRequest,
    RegisterResponse,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from app.schemas.common import MessageResponse
from app.schemas.user import UserOut
from app.services.audit_service import AuditService
from app.services.auth_service import AuthService, public_user_dict
from app.utils.time_utils import utc_now

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    enforce_auth_rate_limit(request, "register")
    ip = request.client.host if request.client else None
    return AuthService(db).register(payload, ip_address=ip)


@router.post("/verify-email")
def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    ip = request.client.host if request.client else None
    return AuthService(db).verify_email(payload.token, ip_address=ip)


@router.post("/resend-verification")
def resend_verification(
    payload: ResendVerificationRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    enforce_auth_rate_limit(request, "resend_verification")
    ip = request.client.host if request.client else None
    return AuthService(db).resend_verification(payload.email, ip_address=ip)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    enforce_auth_rate_limit(request, "login")
    ip = request.client.host if request.client else None
    return AuthService(db).login(payload, ip_address=ip)


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(
    payload: RefreshTokenRequest,
    db: Database = Depends(get_db),
):
    return AuthService(db).refresh_session(payload.refresh_token)


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    payload: Optional[LogoutRequest] = None,
    user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    ip = request.client.host if request.client else None
    AuthService(db).logout(user, payload.refresh_token if payload else None, ip_address=ip)
    return MessageResponse(message="Logged out successfully.")


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    enforce_auth_rate_limit(request, "forgot_password")
    ip = request.client.host if request.client else None
    return AuthService(db).forgot_password(payload.email, ip_address=ip)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Database = Depends(get_db),
):
    ip = request.client.host if request.client else None
    res = AuthService(db).reset_password(payload, ip_address=ip)
    return MessageResponse(message=res["message"])


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    user: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    ip = request.client.host if request.client else None
    res = AuthService(db).change_password(user, payload, ip_address=ip)
    return MessageResponse(message=res["message"])


@router.get("/me", response_model=UserOut)
def get_me(user: dict = Depends(get_current_user)):
    return public_user_dict(user)


@router.get("/admin/operators")
def list_pending_operators(
    status_filter: str = Query(default="pending_approval"),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    items, total = UserRepository(db).list_users(status=status_filter, limit=100, offset=0)
    return {"items": [public_user_dict(u) for u in items], "total": total}


@router.patch("/admin/operators/{user_id}/approve")
def approve_operator(
    user_id: str,
    admin_user: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    repo = UserRepository(db)
    target = repo.find_by_id(user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    updated = repo.update_user(
        user_id,
        {"status": AccountStatus.ACTIVE.value, "updated_at": utc_now()},
    )
    assert updated is not None
    AuditService(db).record(
        action="admin.operator_approved",
        resource_type="user",
        resource_id=user_id,
        actor=admin_user,
    )
    return public_user_dict(updated)


@router.patch("/admin/operators/{user_id}/reject")
def reject_operator(
    user_id: str,
    admin_user: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    repo = UserRepository(db)
    target = repo.find_by_id(user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    updated = repo.update_user(
        user_id,
        {"status": AccountStatus.SUSPENDED.value, "updated_at": utc_now()},
    )
    assert updated is not None
    AuditService(db).record(
        action="admin.operator_rejected",
        resource_type="user",
        resource_id=user_id,
        actor=admin_user,
    )
    return public_user_dict(updated)
