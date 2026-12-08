from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user, require_roles
from app.models.enums import HazardType, IncidentStatus, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.incident import (
    IncidentCreate,
    IncidentOut,
    IncidentStatusUpdate,
    ResponseActionCreate,
    ResponseActionOut,
)
from app.services.incident_service import IncidentService

router = APIRouter(prefix="/incidents", tags=["Incidents"])


@router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def submit_incident(
    payload: IncidentCreate,
    actor: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    return IncidentService(db).create_incident(payload, actor)


@router.get("", response_model=PaginatedResponse[IncidentOut])
def list_incidents(
    region: Optional[str] = None,
    hazard_type: Optional[HazardType] = None,
    status_filter: Optional[IncidentStatus] = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    actor: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    items, total = IncidentService(db).list_incidents(
        actor=actor,
        region=region,
        hazard_type=hazard_type.value if hazard_type else None,
        status_filter=status_filter.value if status_filter else None,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(
    incident_id: str,
    actor: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    return IncidentService(db).get_incident(incident_id, actor)


@router.patch("/{incident_id}/status", response_model=IncidentOut)
def update_incident_status(
    incident_id: str,
    payload: IncidentStatusUpdate,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
    db: Database = Depends(get_db),
):
    return IncidentService(db).update_status(incident_id, payload, actor)


@router.post("/{incident_id}/actions", response_model=ResponseActionOut, status_code=status.HTTP_201_CREATED)
def add_incident_response_action(
    incident_id: str,
    payload: ResponseActionCreate,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
    db: Database = Depends(get_db),
):
    return IncidentService(db).add_response_action(incident_id, payload, actor)
