from __future__ import annotations

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user
from app.schemas.route import RouteEstimateOut, RouteEstimateRequest
from app.services.route_service import RouteService

router = APIRouter(prefix="/routes", tags=["Route Estimation"])


@router.post("/estimate", response_model=RouteEstimateOut)
def estimate_route(
    payload: RouteEstimateRequest,
    actor: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    return RouteService(db).estimate(payload, actor)
