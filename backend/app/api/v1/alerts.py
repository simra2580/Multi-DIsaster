from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user, require_roles
from app.models.enums import AlertStatus, RiskLevel, UserRole
from app.schemas.alert import AlertActionRequest, AlertCreate, AlertOut
from app.schemas.common import PaginatedResponse
from app.services.alert_service import AlertService

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=PaginatedResponse[AlertOut])
def list_alerts(
    region: Optional[str] = None,
    risk_level: Optional[RiskLevel] = None,
    status_filter: Optional[AlertStatus] = Query(default=None, alias="status"),
    acknowledged: Optional[bool] = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    items, total = AlertService(db).list_alerts(
        region=region,
        risk_level=risk_level.value if risk_level else None,
        status_filter=status_filter.value if status_filter else None,
        acknowledged=acknowledged,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)


@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
    db: Database = Depends(get_db),
):
    return AlertService(db).create_alert(payload, actor)


@router.patch("/{alert_id}/acknowledge", response_model=AlertOut)
def acknowledge_alert(
    alert_id: str,
    payload: Optional[AlertActionRequest] = None,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
    db: Database = Depends(get_db),
):
    return AlertService(db).acknowledge_alert(alert_id, actor, payload.note if payload else None)


@router.patch("/{alert_id}/resolve", response_model=AlertOut)
def resolve_alert(
    alert_id: str,
    payload: Optional[AlertActionRequest] = None,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
    db: Database = Depends(get_db),
):
    return AlertService(db).resolve_alert(alert_id, actor, payload.note if payload else None)
