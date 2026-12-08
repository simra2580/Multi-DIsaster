from __future__ import annotations

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user
from app.schemas.analytics import AnalyticsSummaryOut
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary", response_model=AnalyticsSummaryOut)
def get_analytics_summary(
    _: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    return AnalyticsService(db).get_summary()
