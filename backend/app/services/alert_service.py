from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo.database import Database

from app.models.enums import AlertStatus
from app.repositories.domain_repos import AlertRepository, ResponseActionRepository
from app.schemas.alert import AlertCreate
from app.services.audit_service import AuditService
from app.utils.time_utils import utc_now


class AlertService:
    def __init__(self, db: Database) -> None:
        self.repo = AlertRepository(db)
        self.actions_repo = ResponseActionRepository(db)
        self.audit = AuditService(db)

    def create_alert(self, payload: AlertCreate, actor: Dict[str, Any]) -> Dict[str, Any]:
        now = utc_now()
        doc = self.repo.insert_one(
            {
                "hazard_type": payload.hazard_type.value,
                "risk_level": payload.risk_level.value,
                "region": payload.region.strip(),
                "latitude": payload.latitude,
                "longitude": payload.longitude,
                "title": payload.title.strip(),
                "explanation": payload.explanation.strip(),
                "recommended_actions": payload.recommended_actions,
                "related_assessment_id": payload.related_assessment_id,
                "related_incident_id": payload.related_incident_id,
                "status": AlertStatus.ACTIVE.value,
                "acknowledged": False,
                "acknowledged_by": None,
                "acknowledged_at": None,
                "resolved_by": None,
                "resolved_at": None,
                "delivery_mode": "in_app_only",
                "created_at": now,
                "updated_at": now,
            }
        )
        self.audit.record(
            action="alert.create",
            resource_type="alert",
            resource_id=doc["id"],
            actor=actor,
            details={"region": doc["region"], "risk_level": doc["risk_level"]},
        )
        return doc

    def list_alerts(
        self,
        region: Optional[str] = None,
        risk_level: Optional[str] = None,
        status_filter: Optional[str] = None,
        acknowledged: Optional[bool] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        return self.repo.list_alerts(
            region=region,
            risk_level=risk_level,
            status=status_filter,
            acknowledged=acknowledged,
            limit=limit,
            offset=offset,
        )

    def acknowledge_alert(
        self,
        alert_id: str,
        actor: Dict[str, Any],
        note: Optional[str] = None,
    ) -> Dict[str, Any]:
        existing = self.repo.find_by_id(alert_id)
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")

        now = utc_now()
        next_status = (
            AlertStatus.RESOLVED.value
            if existing.get("status") == AlertStatus.RESOLVED.value
            else AlertStatus.ACKNOWLEDGED.value
        )
        updated = self.repo.update_by_id(
            alert_id,
            {
                "acknowledged": True,
                "acknowledged_by": actor["email"],
                "acknowledged_at": now,
                "status": next_status,
                "updated_at": now,
            },
        )
        assert updated is not None
        self.actions_repo.insert_one(
            {
                "incident_id": None,
                "alert_id": alert_id,
                "actor_id": actor["id"],
                "actor_email": actor["email"],
                "actor_role": actor["role"],
                "action_title": "Alert Acknowledged",
                "notes": note or "Alert acknowledged by authorized personnel.",
                "status_after": next_status,
                "created_at": now,
            }
        )
        self.audit.record(
            action="alert.acknowledge",
            resource_type="alert",
            resource_id=alert_id,
            actor=actor,
            details={"note": note},
        )
        return updated

    def resolve_alert(
        self,
        alert_id: str,
        actor: Dict[str, Any],
        note: Optional[str] = None,
    ) -> Dict[str, Any]:
        existing = self.repo.find_by_id(alert_id)
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")

        now = utc_now()
        updated = self.repo.update_by_id(
            alert_id,
            {
                "acknowledged": True,
                "acknowledged_by": existing.get("acknowledged_by") or actor["email"],
                "acknowledged_at": existing.get("acknowledged_at") or now,
                "resolved_by": actor["email"],
                "resolved_at": now,
                "status": AlertStatus.RESOLVED.value,
                "updated_at": now,
            },
        )
        assert updated is not None
        self.actions_repo.insert_one(
            {
                "incident_id": None,
                "alert_id": alert_id,
                "actor_id": actor["id"],
                "actor_email": actor["email"],
                "actor_role": actor["role"],
                "action_title": "Alert Resolved",
                "notes": note or "Alert marked resolved.",
                "status_after": AlertStatus.RESOLVED.value,
                "created_at": now,
            }
        )
        self.audit.record(
            action="alert.resolve",
            resource_type="alert",
            resource_id=alert_id,
            actor=actor,
            details={"note": note},
        )
        return updated
