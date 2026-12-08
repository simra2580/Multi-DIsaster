from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class USGSNearbyRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    radius_km: float = Field(default=100, gt=0, le=500)


class USGSEventOut(BaseModel):
    id: str
    magnitude: Optional[float] = None
    place: str
    latitude: float
    longitude: float
    depth_km: float
    distance_km: float
    occurred_at: datetime
    url: Optional[str] = None
    tsunami: bool = False
    felt: Optional[int] = None
    alert: Optional[str] = None


class USGSNearbyResponse(BaseModel):
    events: List[USGSEventOut]
    provider: str
    queried_at: datetime
    feed_generated_at: Optional[int] = None
