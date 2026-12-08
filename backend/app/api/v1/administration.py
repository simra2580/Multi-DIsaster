from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pymongo import DESCENDING
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import require_roles
from app.models.enums import UserRole
from app.repositories.domain_repos import AuditLogRepository, NotificationRecordRepository
from app.schemas.admin import (
    AdminOverviewOut,
    AuditLogOut,
    SystemSettingsOut,
    SystemSettingsUpdate,
)
from app.schemas.common import PaginatedResponse
from app.services.admin_service import AdministrationService

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/overview", response_model=AdminOverviewOut)
def get_admin_overview(
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    return AdministrationService(db).get_overview()


@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    items, total = AuditLogRepository(db).find_paginated(
        {}, limit=limit, offset=offset, sort_field="created_at", sort_dir=DESCENDING
    )
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)


@router.get("/settings", response_model=SystemSettingsOut)
def get_system_settings(
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    return AdministrationService(db).get_settings()


@router.patch("/settings", response_model=SystemSettingsOut)
def update_system_settings(
    payload: SystemSettingsUpdate,
    admin_user: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    return AdministrationService(db).update_settings(payload, admin_user)


@router.get("/notifications")
def list_notification_records(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    db: Database = Depends(get_db),
):
    items, total = NotificationRecordRepository(db).find_paginated(
        {}, limit=limit, offset=offset, sort_field="created_at", sort_dir=DESCENDING
    )
    return {"items": items, "total": total, "limit": limit, "offset": offset}
