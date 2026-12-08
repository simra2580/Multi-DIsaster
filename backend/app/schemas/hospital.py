from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class HospitalQueryRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    radius_m: int = Field(default=10000, ge=500, le=50000)


class HospitalOut(BaseModel):
    id: str
    name: str
    category: str
    latitude: float
    longitude: float
    distance_km: float
    address: Optional[str] = None
    phone: Optional[str] = None
    osm_id: Optional[str] = None
    data_source: str = "OpenStreetMap Overpass"
    last_updated: datetime


class HospitalSearchResponseOut(BaseModel):
    facilities: List[HospitalOut]
    provider: str
    provider_available: bool
    disclaimer: str
    message: Optional[str] = None
