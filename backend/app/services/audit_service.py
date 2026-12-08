from __future__ import annotations

from typing import Any, Dict, Optional

from pymongo.database import Database

from app.repositories.domain_repos import AuditLogRepository
from app.utils.time_utils import utc_now


class AuditService:
    def __init__(self, db: Database) -> None:
        self.repo = AuditLogRepository(db)

    def record(
        self,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        actor: Optional[Dict[str, Any]] = None,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        doc = {
            "actor_id": actor.get("id") if actor else None,
            "actor_email": actor.get("email") if actor else None,
            "actor_role": actor.get("role") if actor else None,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": details or {},
            "ip_address": ip_address,
            "created_at": utc_now(),
        }
        return self.repo.insert_one(doc)
