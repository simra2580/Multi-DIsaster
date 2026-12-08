from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.permissions import get_current_active_verified_user
from app.integrations.seismic.usgs import USGSComCatAdapter
from app.schemas.seismic import USGSNearbyRequest, USGSNearbyResponse

router = APIRouter(prefix="/data-sources/usgs", tags=["External Seismic Data"])


@router.post("/earthquakes/nearby", response_model=USGSNearbyResponse)
def nearby_usgs_earthquakes(
    payload: USGSNearbyRequest,
    _: dict = Depends(get_current_active_verified_user),
):
    try:
        return USGSComCatAdapter().find_nearby_events(
            latitude=payload.latitude,
            longitude=payload.longitude,
            radius_km=payload.radius_km,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"USGS ComCat feed unavailable: {exc}",
        ) from exc
