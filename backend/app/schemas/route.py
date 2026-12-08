from __future__ import annotations

from datetime import datetime
from typing import List, Optional, Tuple

from pydantic import BaseModel, Field


class AvoidPoint(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)


class RouteEstimateRequest(BaseModel):
    origin_lat: float = Field(..., ge=-90, le=90)
    origin_lon: float = Field(..., ge=-180, le=180)
    destination_lat: float = Field(..., ge=-90, le=90)
    destination_lon: float = Field(..., ge=-180, le=180)
    origin_label: Optional[str] = Field(default="Origin", max_length=150)
    destination_label: Optional[str] = Field(default="Destination", max_length=150)
    avoid_points: List[AvoidPoint] = Field(default_factory=list)


class RouteStepOut(BaseModel):
    instruction: str
    distance_m: float
    duration_s: float


class RouteEndpointOut(BaseModel):
    label: str
    latitude: float
    longitude: float


class RouteEstimateOut(BaseModel):
    id: Optional[str] = None
    origin: RouteEndpointOut
    destination: RouteEndpointOut
    distance_km: float
    duration_minutes: float
    coordinates: List[Tuple[float, float]]
    steps: List[RouteStepOut]
    provider: str
    provider_available: bool
    hazard_avoidance_active: bool = False
    warnings: List[str]
    computed_at: datetime
