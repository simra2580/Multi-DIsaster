from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user, require_roles
from app.models.enums import UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.observation import (
    ObservationCreate,
    ObservationOut,
    OpenMeteoCollectRequest,
)
from app.services.observation_service import ObservationService

router = APIRouter(tags=["Environmental Observations"])


@router.post("/observations", response_model=ObservationOut, status_code=status.HTTP_201_CREATED)
def create_observation(
    payload: ObservationCreate,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.ENVIRONMENTAL_OFFICER)),
    db: Database = Depends(get_db),
):
    return ObservationService(db).create_observation(payload, actor)


@router.get("/observations", response_model=PaginatedResponse[ObservationOut])
def list_observations(
    region: Optional[str] = None,
    source_type: Optional[str] = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    items, total = ObservationService(db).list_observations(
        region=region,
        source_type=source_type,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)


@router.post("/data-sources/open-meteo/collect", response_model=ObservationOut)
def collect_open_meteo_weather(
    payload: OpenMeteoCollectRequest,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.ENVIRONMENTAL_OFFICER)),
    db: Database = Depends(get_db),
):
    return ObservationService(db).collect_open_meteo_weather(
        payload.region,
        payload.latitude,
        payload.longitude,
        actor,
    )


@router.post("/data-sources/open-meteo/air-quality/collect", response_model=ObservationOut)
def collect_open_meteo_air_quality(
    payload: OpenMeteoCollectRequest,
    actor: dict = Depends(require_roles(UserRole.ADMIN, UserRole.ENVIRONMENTAL_OFFICER)),
    db: Database = Depends(get_db),
):
    return ObservationService(db).collect_open_meteo_air_quality(
        payload.region,
        payload.latitude,
        payload.longitude,
        actor,
    )
