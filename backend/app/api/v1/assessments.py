from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.core.database import get_db
from app.core.permissions import get_current_active_verified_user, require_roles
from app.models.enums import HazardType, RiskLevel, UserRole
from app.schemas.assessment import AssessmentOut, ModelStatusOut, RunAssessmentRequest
from app.schemas.common import PaginatedResponse
from app.services.assessment_service import AssessmentService

router = APIRouter(tags=["Risk Assessments & ML Governance"])


@router.post("/assessments/run", response_model=List[AssessmentOut])
def run_assessment(
    payload: RunAssessmentRequest,
    actor: dict = Depends(
        require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.ENVIRONMENTAL_OFFICER)
    ),
    db: Database = Depends(get_db),
):
    return AssessmentService(db).run_assessment(payload, actor)


@router.get("/assessments", response_model=PaginatedResponse[AssessmentOut])
def list_assessments(
    region: Optional[str] = None,
    hazard_type: Optional[HazardType] = None,
    risk_level: Optional[RiskLevel] = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: dict = Depends(get_current_active_verified_user),
    db: Database = Depends(get_db),
):
    items, total = AssessmentService(db).list_assessments(
        region=region,
        hazard_type=hazard_type.value if hazard_type else None,
        risk_level=risk_level.value if risk_level else None,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)


@router.get("/models/status", response_model=List[ModelStatusOut])
def get_models_status(db: Database = Depends(get_db)):
    return AssessmentService(db).get_models_status()
