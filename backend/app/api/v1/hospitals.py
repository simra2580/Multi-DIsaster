from __future__ import annotations

from fastapi import APIRouter

from app.schemas.hospital import HospitalQueryRequest, HospitalSearchResponseOut
from app.services.hospital_service import HospitalService

router = APIRouter(prefix="/hospitals", tags=["Hospitals & Facilities"])


@router.post("/nearby", response_model=HospitalSearchResponseOut)
def find_nearby_hospitals(payload: HospitalQueryRequest):
    # OpenStreetMap facility locations are public reference data. This endpoint
    # does not read or modify user records, so discovery should work without
    # requiring an active, email-verified account.
    return HospitalService().find_nearby(payload)
