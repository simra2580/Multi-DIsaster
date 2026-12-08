from __future__ import annotations

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user
from app.schemas.recommendation import RecommendationRequest, RecommendationResponseOut
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.post("", response_model=RecommendationResponseOut)
def get_recommendations(
    payload: RecommendationRequest,
    _: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    return RecommendationService(db).generate(
        hazard_type=payload.hazard_type,
        risk_level=payload.risk_level,
        region=payload.region,
        audience=payload.audience,
        persist=False,
    )
