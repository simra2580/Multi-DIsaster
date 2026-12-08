from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.database import ping_database
from app.schemas.common import HealthResponse
from app.utils.time_utils import utc_now

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
@router.get("/api/v1/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    db_ok, db_err = ping_database()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        api_online=True,
        database_connected=db_ok,
        database_error=db_err,
        environment=settings.ENVIRONMENT,
        smtp_configured=settings.smtp_configured,
        checked_at=utc_now(),
    )
