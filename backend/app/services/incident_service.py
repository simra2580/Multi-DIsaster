from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo.database import Database

from app.models.enums import IncidentStatus, UserRole
from app.repositories.domain_repos import IncidentRepository, ResponseActionRepository
from app.schemas.incident import IncidentCreate, IncidentStatusUpdate, ResponseActionCreate
from app.services.audit_service import AuditService
from app.utils.time_utils import utc_now


class IncidentService:
    def __init__(self, db: Database) -> None:
        self.repo = IncidentRepository(db)
        self.actions_repo = ResponseActionRepository(db)
        self.audit = AuditService(db)

    def create_incident(self, payload: IncidentCreate, actor: Dict[str, Any]) -> Dict[str, Any]:
        now = utc_now()
        doc = self.repo.insert_one(
            {
                "hazard_type": payload.hazard_type.value,
                "region": payload.region.strip(),
                "latitude": payload.latitude,
                "longitude": payload.longitude,
                "severity": payload.severity.value,
                "description": payload.description.strip(),
                "reported_at": now,
                "reporter_id": actor["id"],
                "reporter_name": payload.reporter_name or actor.get("full_name"),
                "reporter_contact": payload.reporter_contact or actor.get("phone_number"),
                "status": IncidentStatus.SUBMITTED.value,
                "assigned_officer_id": None,
                "assigned_officer_name": None,
                "response_notes": None,
                "image_preview_name": payload.image_preview_name,
                "updated_at": now,
            }
        )
        self.actions_repo.insert_one(
            {
                "incident_id": doc["id"],
                "alert_id": None,
                "actor_id": actor["id"],
                "actor_email": actor["email"],
                "actor_role": actor["role"],
                "action_title": "Incident Submitted",
                "notes": "Community/field incident submitted with initial status 'submitted'.",
                "status_after": IncidentStatus.SUBMITTED.value,
                "created_at": now,
            }
        )
        self.audit.record(
            action="incident.create",
            resource_type="incident",
            resource_id=doc["id"],
            actor=actor,
            details={"region": doc["region"], "hazard_type": doc["hazard_type"]},
        )
        doc["timeline"] = self.actions_repo.list_for_incident(doc["id"])
        return doc

    def list_incidents(
        self,
        actor: Dict[str, Any],
        region: Optional[str] = None,
        hazard_type: Optional[str] = None,
        status_filter: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        # Citizens only view their own submitted incident reports; officers/admins view all.
        reporter_filter = actor["id"] if actor["role"] == UserRole.CITIZEN.value else None
        items, total = self.repo.list_incidents(
            region=region,
            hazard_type=hazard_type,
            status=status_filter,
            reporter_id=reporter_filter,
            limit=limit,
            offset=offset,
        )
        for item in items:
            item["timeline"] = self.actions_repo.list_for_incident(item["id"])
        return items, total

    def get_incident(self, incident_id: str, actor: Dict[str, Any]) -> Dict[str, Any]:
        doc = self.repo.find_by_id(incident_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")
        if actor["role"] == UserRole.CITIZEN.value and doc.get("reporter_id") != actor["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only inspect incidents you submitted.",
            )
        doc["timeline"] = self.actions_repo.list_for_incident(doc["id"])
        return doc

    def update_status(
        self,
        incident_id: str,
        payload: IncidentStatusUpdate,
        actor: Dict[str, Any],
    ) -> Dict[str, Any]:
        existing = self.repo.find_by_id(incident_id)
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")

        now = utc_now()
        update_fields: Dict[str, Any] = {
            "status": payload.status.value,
            "updated_at": now,
        }
        if payload.assigned_officer_id is not None:
            update_fields["assigned_officer_id"] = payload.assigned_officer_id
        if payload.assigned_officer_name is not None:
            update_fields["assigned_officer_name"] = payload.assigned_officer_name
        if payload.response_note is not None:
            update_fields["response_notes"] = payload.response_note

        updated = self.repo.update_by_id(incident_id, update_fields)
        assert updated is not None

        self.actions_repo.insert_one(
            {
                "incident_id": incident_id,
                "alert_id": None,
                "actor_id": actor["id"],
                "actor_email": actor["email"],
                "actor_role": actor["role"],
                "action_title": f"Status updated to {payload.status.value}",
                "notes": payload.response_note or f"Status transitioned from {existing['status']} to {payload.status.value}.",
                "status_after": payload.status.value,
                "created_at": now,
            }
        )
        self.audit.record(
            action="incident.status_update",
            resource_type="incident",
            resource_id=incident_id,
            actor=actor,
            details={"from": existing["status"], "to": payload.status.value},
        )
        updated["timeline"] = self.actions_repo.list_for_incident(incident_id)
        return updated

    def add_response_action(
        self,
        incident_id: str,
        payload: ResponseActionCreate,
        actor: Dict[str, Any],
    ) -> Dict[str, Any]:
        existing = self.repo.find_by_id(incident_id)
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")

        now = utc_now()
        if payload.status_after:
            self.repo.update_by_id(
                incident_id,
                {
                    "status": payload.status_after.value,
                    "response_notes": payload.notes,
                    "updated_at": now,
                },
            )

        action_doc = self.actions_repo.insert_one(
            {
                "incident_id": incident_id,
                "alert_id": None,
                "actor_id": actor["id"],
                "actor_email": actor["email"],
                "actor_role": actor["role"],
                "action_title": payload.action_title.strip(),
                "notes": payload.notes.strip(),
                "status_after": payload.status_after.value if payload.status_after else None,
                "created_at": now,
            }
        )
        self.audit.record(
            action="incident.response_action",
            resource_type="incident",
            resource_id=incident_id,
            actor=actor,
            details={"action_title": payload.action_title},
        )
        return action_doc
