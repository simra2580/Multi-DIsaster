from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.enums import AlertStatus, HazardType, RiskLevel


class AlertCreate(BaseModel):
    hazard_type: HazardType
    risk_level: RiskLevel
    region: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    title: str = Field(..., min_length=5, max_length=200)
    explanation: str = Field(..., min_length=10, max_length=2000)
    recommended_actions: List[str] = Field(default_factory=list)
    related_assessment_id: Optional[str] = None
    related_incident_id: Optional[str] = None


class AlertActionRequest(BaseModel):
    note: Optional[str] = Field(default=None, max_length=500)


class AlertOut(BaseModel):
    id: str
    hazard_type: HazardType
    risk_level: RiskLevel
    region: str
    latitude: float
    longitude: float
    title: str
    explanation: str
    recommended_actions: List[str]
    related_assessment_id: Optional[str] = None
    related_incident_id: Optional[str] = None
    status: AlertStatus
    acknowledged: bool
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    resolved_by: Optional[str] = None
    resolved_at: Optional[datetime] = None
    delivery_mode: str = "in_app_only"
    created_at: datetime
    updated_at: datetime
