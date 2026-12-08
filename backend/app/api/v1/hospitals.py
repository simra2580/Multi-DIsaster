from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.permissions import get_current_active_verified_user
from app.schemas.hospital import HospitalQueryRequest, HospitalSearchResponseOut
from app.services.hospital_service import HospitalService

router = APIRouter(prefix="/hospitals", tags=["Hospitals & Facilities"])


@router.post("/nearby", response_model=HospitalSearchResponseOut)
def find_nearby_hospitals(
    payload: HospitalQueryRequest,
    _: dict = Depends(get_current_active_verified_user),
):
    return HospitalService().find_nearby(payload)
