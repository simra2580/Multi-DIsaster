from __future__ import annotations

from typing import Callable, Dict, List

from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.database import Database

from app.core.config import get_settings
from app.core.database import get_db, serialize_doc
from app.core.security import decode_access_token
from app.models.enums import AccountStatus, UserRole

bearer_scheme = HTTPBearer(auto_error=False)

# Authoritative server-side Role-Permission Matrix
ROLE_PERMISSIONS: Dict[UserRole, List[str]] = {
    UserRole.ADMIN: [
        "users:read",
        "users:manage",
        "users:approve_operators",
        "observations:read",
        "observations:create",
        "assessments:read",
        "assessments:run",
        "incidents:read_all",
        "incidents:create",
        "incidents:manage",
        "alerts:read",
        "alerts:create",
        "alerts:acknowledge",
        "alerts:resolve",
        "recommendations:read",
        "hospitals:read",
        "routes:estimate",
        "analytics:read",
        "admin:settings",
        "admin:audit_logs",
    ],
    UserRole.OPERATOR: [
        "observations:read",
        "assessments:read",
        "assessments:run",
        "incidents:read_all",
        "incidents:create",
        "incidents:manage",
        "alerts:read",
        "alerts:acknowledge",
        "alerts:resolve",
        "recommendations:read",
        "hospitals:read",
        "routes:estimate",
        "analytics:read",
    ],
    UserRole.ENVIRONMENTAL_OFFICER: [
        "observations:read",
        "observations:create",
        "assessments:read",
        "assessments:run",
        "incidents:read_public",
        "incidents:create",
        "alerts:read",
        "recommendations:read",
        "hospitals:read",
        "routes:estimate",
        "analytics:read",
    ],
    UserRole.CITIZEN: [
        "observations:read_public",
        "assessments:read_public",
        "incidents:read_own",
        "incidents:create",
        "alerts:read_public",
        "recommendations:read",
        "hospitals:read",
        "routes:estimate",
        "profile:manage_own",
    ],
}


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Database = Depends(get_db),
) -> dict:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    user_id = payload["sub"]

    query_id: object = user_id
    if ObjectId.is_valid(user_id):
        query_id = ObjectId(user_id)

    user_doc = db["users"].find_one({"_id": query_id})
    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account no longer exists.",
        )

    user = serialize_doc(user_doc)
    assert user is not None

    if user.get("status") in {AccountStatus.DISABLED.value, AccountStatus.SUSPENDED.value}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is {user.get('status')}. Contact an administrator.",
        )

    return user


def get_current_active_verified_user(
    user: dict = Depends(get_current_user),
) -> dict:
    settings = get_settings()
    if settings.REQUIRE_EMAIL_VERIFICATION and not user.get("email_verified", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email address is not verified. Please verify your email before accessing this resource.",
        )

    if user.get("status") == AccountStatus.PENDING_APPROVAL.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is pending administrator approval.",
        )

    if user.get("status") != AccountStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account status '{user.get('status')}' cannot access this endpoint.",
        )
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[dict], dict]:
    allowed_values = {r.value for r in allowed_roles}

    def dependency(user: dict = Depends(get_current_active_verified_user)) -> dict:
        if user.get("role") not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role permissions for this operation.",
            )
        return user

    return dependency
