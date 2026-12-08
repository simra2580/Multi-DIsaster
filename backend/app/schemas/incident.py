from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.enums import HazardType, IncidentStatus, RiskLevel


class IncidentCreate(BaseModel):
    hazard_type: HazardType
    region: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    severity: RiskLevel = RiskLevel.MODERATE
    description: str = Field(..., min_length=10, max_length=2000)
    reporter_name: Optional[str] = Field(default=None, max_length=120)
    reporter_contact: Optional[str] = Field(default=None, max_length=120)
    image_preview_name: Optional[str] = Field(default=None, max_length=200)


class IncidentStatusUpdate(BaseModel):
    status: IncidentStatus
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    response_note: Optional[str] = Field(default=None, max_length=1000)


class ResponseActionCreate(BaseModel):
    action_title: str = Field(..., min_length=3, max_length=200)
    notes: str = Field(..., min_length=3, max_length=1500)
    status_after: Optional[IncidentStatus] = None


class ResponseActionOut(BaseModel):
    id: str
    incident_id: Optional[str] = None
    alert_id: Optional[str] = None
    actor_id: str
    actor_email: str
    actor_role: str
    action_title: str
    notes: str
    status_after: Optional[str] = None
    created_at: datetime


class IncidentOut(BaseModel):
    id: str
    hazard_type: HazardType
    region: str
    latitude: float
    longitude: float
    severity: RiskLevel
    description: str
    reported_at: datetime
    reporter_id: Optional[str] = None
    reporter_name: Optional[str] = None
    reporter_contact: Optional[str] = None
    status: IncidentStatus
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    response_notes: Optional[str] = None
    image_preview_name: Optional[str] = None
    timeline: List[ResponseActionOut] = Field(default_factory=list)
    updated_at: datetime
