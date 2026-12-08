from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import (
    ROLE_PERMISSIONS,
    get_current_active_verified_user,
    get_current_user,
    require_roles,
)
from app.models.enums import UserRole
from app.repositories.user_repo import UserRepository
from app.schemas.common import PaginatedResponse
from app.schemas.user import (
    AdminUserRoleStatusUpdate,
    ProfileUpdateRequest,
    RolePermissionMatrixOut,
    UserOut,
)
from app.services.audit_service import AuditService
from app.services.auth_service import public_user_dict
from app.utils.time_utils import utc_now

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut)
def read_own_profile(user: dict = Depends(get_current_user)):
    return public_user_dict(user)


@router.patch("/me", response_model=UserOut)
def update_own_profile(
    payload: ProfileUpdateRequest,
    user: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    fields = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if not fields:
        return public_user_dict(user)
    fields["updated_at"] = utc_now()
    updated = UserRepository(db).update_user(user["id"], fields)
    assert updated is not None
    AuditService(db).record(
        action="user.profile_update",
        resource_type="user",
        resource_id=user["id"],
        actor=user,
        details={"updated_fields": list(fields.keys())},
    )
    return public_user_dict(updated)


@router.get("/roles/matrix", response_model=RolePermissionMatrixOut)
def get_role_matrix():
    return RolePermissionMatrixOut(
        matrix={role.value: perms for role, perms in ROLE_PERMISSIONS.items()}
    )


@router.get("", response_model=PaginatedResponse[UserOut])
def list_users(
    role: Optional[UserRole] = None,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    items, total = UserRepository(db).list_users(
        role=role.value if role else None,
        status=status_filter,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[UserOut(**public_user_dict(u)) for u in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.patch("/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: str,
    payload: AdminUserRoleStatusUpdate,
    admin_user: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    repo = UserRepository(db)
    target = repo.find_by_id(user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user_id == admin_user["id"] and payload.role and payload.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot demote their own active account.",
        )

    updates: dict = {"updated_at": utc_now()}
    if payload.role:
        updates["role"] = payload.role.value
    if payload.status:
        updates["status"] = payload.status.value

    updated = repo.update_user(user_id, updates)
    assert updated is not None
    AuditService(db).record(
        action="admin.user_update",
        resource_type="user",
        resource_id=user_id,
        actor=admin_user,
        details={"updates": updates, "reason": payload.reason},
    )
    return public_user_dict(updated)
