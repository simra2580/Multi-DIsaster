from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from pymongo import DESCENDING
from pymongo.database import Database

from app.repositories.base import BaseRepository


class ObservationRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "observations")

    def list_observations(
        self,
        region: Optional[str] = None,
        source_type: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q: Dict[str, Any] = {}
        if region:
            q["region"] = {"$regex": f"^{region}$", "$options": "i"}
        if source_type:
            q["source_type"] = source_type
        return self.find_paginated(q, limit=limit, offset=offset, sort_field="observed_at", sort_dir=DESCENDING)


class AssessmentRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "assessments")

    def list_assessments(
        self,
        region: Optional[str] = None,
        hazard_type: Optional[str] = None,
        risk_level: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q: Dict[str, Any] = {}
        if region:
            q["region"] = {"$regex": f"^{region}$", "$options": "i"}
        if hazard_type:
            q["hazard_type"] = hazard_type
        if risk_level:
            q["risk_level"] = risk_level
        return self.find_paginated(q, limit=limit, offset=offset, sort_field="assessed_at", sort_dir=DESCENDING)


class IncidentRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "incidents")

    def list_incidents(
        self,
        region: Optional[str] = None,
        hazard_type: Optional[str] = None,
        status: Optional[str] = None,
        reporter_id: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q: Dict[str, Any] = {}
        if region:
            q["region"] = {"$regex": f"^{region}$", "$options": "i"}
        if hazard_type:
            q["hazard_type"] = hazard_type
        if status:
            q["status"] = status
        if reporter_id:
            q["reporter_id"] = reporter_id
        return self.find_paginated(q, limit=limit, offset=offset, sort_field="reported_at", sort_dir=DESCENDING)


class ResponseActionRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "response_actions")

    def list_for_incident(self, incident_id: str) -> List[Dict[str, Any]]:
        items, _ = self.find_paginated({"incident_id": incident_id}, limit=100, offset=0, sort_field="created_at", sort_dir=DESCENDING)
        return items


class AlertRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "alerts")

    def list_alerts(
        self,
        region: Optional[str] = None,
        risk_level: Optional[str] = None,
        status: Optional[str] = None,
        acknowledged: Optional[bool] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q: Dict[str, Any] = {}
        if region:
            q["region"] = {"$regex": f"^{region}$", "$options": "i"}
        if risk_level:
            q["risk_level"] = risk_level
        if status:
            q["status"] = status
        if acknowledged is not None:
            q["acknowledged"] = acknowledged
        return self.find_paginated(q, limit=limit, offset=offset, sort_field="created_at", sort_dir=DESCENDING)


class RecommendationRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "recommendations")


class AuditLogRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "audit_logs")


class NotificationRecordRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "notification_records")


class SystemSettingsRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "system_settings")
