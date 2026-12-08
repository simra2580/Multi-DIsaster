from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field

from app.models.enums import ObservationQualityStatus, ObservationSourceType


class ObservationCreate(BaseModel):
    region: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    observation_type: str = Field(default="environmental_snapshot", max_length=80)
    measurement_value: Optional[float] = None
    measurement_unit: Optional[str] = Field(default=None, max_length=32)
    observed_at: Optional[datetime] = None
    source_type: ObservationSourceType = ObservationSourceType.MANUAL_ENTRY
    source: str = Field(default="Manual Officer Telemetry Entry", max_length=150)
    source_reference: Optional[str] = Field(default=None, max_length=200)
    temperature_c: Optional[float] = Field(default=None, ge=-80, le=70)
    humidity_pct: Optional[float] = Field(default=None, ge=0, le=100)
    rainfall_mm: Optional[float] = Field(default=None, ge=0, le=2000)
    wind_speed_kmh: Optional[float] = Field(default=None, ge=0, le=450)
    pressure_hpa: Optional[float] = Field(default=None, ge=800, le=1100)
    aqi: Optional[float] = Field(default=None, ge=0, le=1000)
    pm25: Optional[float] = Field(default=None, ge=0, le=2000)
    pm10: Optional[float] = Field(default=None, ge=0, le=3000)
    notes: Optional[str] = Field(default=None, max_length=500)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ObservationOut(BaseModel):
    id: str
    region: str
    latitude: float
    longitude: float
    observation_type: str
    measurement_value: Optional[float] = None
    measurement_unit: Optional[str] = None
    observed_at: datetime
    source: str
    source_type: ObservationSourceType
    source_reference: Optional[str] = None
    quality_status: ObservationQualityStatus
    recorded_by: Optional[str] = None
    recorded_by_email: Optional[str] = None
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    rainfall_mm: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    pressure_hpa: Optional[float] = None
    aqi: Optional[float] = None
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    notes: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class OpenMeteoCollectRequest(BaseModel):
    region: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
