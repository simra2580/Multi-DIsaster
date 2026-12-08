from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.enums import HazardType, RiskLevel


class RecommendationRequest(BaseModel):
    hazard_type: HazardType
    risk_level: RiskLevel = RiskLevel.MODERATE
    region: Optional[str] = None
    audience: str = Field(default="general_public", max_length=60)


class RecommendationRecordOut(BaseModel):
    id: str
    hazard_type: HazardType
    risk_level: RiskLevel
    audience: str
    action: str
    priority: str
    source_reference: str
    created_at: datetime


class RecommendationResponseOut(BaseModel):
    hazard_type: HazardType
    risk_level: RiskLevel
    region: Optional[str] = None
    audience: str
    actions: List[str]
    records: List[RecommendationRecordOut] = Field(default_factory=list)
    disclaimer: str
    source_type: str = "documented_rule_baseline"
