from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional, Union

from pydantic import BaseModel, Field

from app.models.enums import AssessmentMethod, HazardType, RiskLevel


class RunAssessmentRequest(BaseModel):
    region: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    hazard_types: List[HazardType] = Field(..., min_length=1)
    lookback_hours: int = Field(default=24, ge=1, le=720)
    use_rule_baseline: bool = True


class ContributingFactorOut(BaseModel):
    feature: str
    label: str
    observed_value: Optional[Union[float, int, str]] = None
    unit: Optional[str] = None
    threshold_reference: Optional[str] = None
    contribution_weight: float = Field(ge=0, le=100)
    impact: str  # elevating | stabilizing | missing
    explanation: str
    shap_value: Optional[float] = None


class AssessmentOut(BaseModel):
    id: str
    region: str
    latitude: float
    longitude: float
    hazard_type: HazardType
    risk_level: RiskLevel
    risk_score: Optional[float] = None
    assessment_method: AssessmentMethod
    model_version: str
    model_status: str
    evidence_coverage_pct: float
    assessed_at: datetime
    lookback_hours: int
    contributing_factors: List[ContributingFactorOut]
    available_features: List[str]
    missing_features: List[str]
    evidence_references: List[str] = Field(default_factory=list)
    limitations: List[str]
    recommendations: List[str]
    summary_explanation: str
    explanation_method: Optional[str] = None
    shap_base_value: Optional[float] = None
    shap_output_value: Optional[float] = None
    explanation_details: Optional[Dict[str, Any]] = None
    status: str = "completed"
    requested_by: Optional[str] = None


class ModelStatusOut(BaseModel):
    hazard_type: HazardType
    artifact_present: bool
    artifact_valid: bool
    status: str
    model_version: Optional[str] = None
    last_evaluated_at: Optional[datetime] = None
    configured_live_sources: List[str]
    missing_live_features: List[str]
    notes: str
