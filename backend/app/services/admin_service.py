from __future__ import annotations

from typing import Any, Dict, List

from pymongo.database import Database

from app.core.config import get_settings
from app.core.database import ping_database
from app.integrations.weather.open_meteo import get_external_feed_status
from app.models.enums import AccountStatus
from app.repositories.domain_repos import AuditLogRepository, SystemSettingsRepository
from app.repositories.user_repo import UserRepository
from app.schemas.admin import SystemSettingsUpdate
from app.services.audit_service import AuditService
from app.utils.time_utils import utc_now


class AdministrationService:
    def __init__(self, db: Database) -> None:
        self.db = db
        self.settings = get_settings()
        self.users = UserRepository(db)
        self.audit_repo = AuditLogRepository(db)
        self.sys_repo = SystemSettingsRepository(db)
        self.audit = AuditService(db)

    def get_integrations(self) -> List[Dict[str, Any]]:
        feed_status = get_external_feed_status()
        return [
            {
                "key": "smtp",
                "name": "SMTP Email Delivery",
                "owner_team": "Core Platform",
                "configured": self.settings.smtp_configured,
                "status": "configured" if self.settings.smtp_configured else "unconfigured",
                "notes": "Real email verification & reset delivery requires SMTP_HOST credentials in backend/.env.",
            },
            {
                "key": "open_meteo",
                "name": "Open-Meteo Weather & Air Quality",
                "owner_team": "External API Team",
                "configured": self.settings.OPEN_METEO_ENABLED,
                "status": feed_status["open_meteo"] or "disabled",
                "notes": "Model-derived atmospheric estimates; requires outbound internet access.",
            },
            {
                "key": "nasa_firms",
                "name": "NASA FIRMS Active Fire API",
                "owner_team": "External API Team",
                "configured": bool(self.settings.NASA_FIRMS_MAP_KEY.strip()),
                "status": feed_status["nasa_firms"] or "unconfigured",
                "notes": "Set NASA_FIRMS_MAP_KEY to enable satellite thermal hotspot detections.",
            },
            {
                "key": "overpass_osrm",
                "name": "OpenStreetMap Overpass & OSRM",
                "owner_team": "External API Team",
                "configured": True,
                "status": "adapter_ready",
                "notes": "Public demo endpoints; facility capacities and road closures are not provided.",
            },
            {
                "key": "ml_models",
                "name": "Supervised ML Risk & SHAP Engine",
                "owner_team": "AI/ML Team",
                "configured": False,
                "status": "untrained_artifact_gated",
                "notes": "Requires validated historical datasets and trained artifacts under artifacts/models/.",
            },
        ]

    def get_overview(self) -> Dict[str, Any]:
        db_ok, _ = ping_database()
        return {
            "database_connected": db_ok,
            "environment": self.settings.ENVIRONMENT,
            "total_users": self.db["users"].count_documents({}),
            "pending_approval_users": self.db["users"].count_documents(
                {"status": AccountStatus.PENDING_APPROVAL.value}
            ),
            "unverified_users": self.db["users"].count_documents({"email_verified": False}),
            "total_audit_logs": self.db["audit_logs"].count_documents({}),
            "integrations": self.get_integrations(),
        }

    def get_settings(self) -> Dict[str, Any]:
        doc = self.sys_repo.collection.find_one({"key": "global"})
        if not doc:
            return {
                "key": "global",
                "default_lookback_hours": 24,
                "require_email_verification": self.settings.REQUIRE_EMAIL_VERIFICATION,
                "alert_auto_create_threshold": "high",
                "notes": "Default global configuration.",
                "updated_at": None,
                "updated_by": None,
            }
        doc.pop("_id", None)
        doc["require_email_verification"] = self.settings.REQUIRE_EMAIL_VERIFICATION
        return doc

    def update_settings(self, payload: SystemSettingsUpdate, actor: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_settings()
        fields = {
            "key": "global",
            "default_lookback_hours": payload.default_lookback_hours or current["default_lookback_hours"],
            "alert_auto_create_threshold": payload.alert_auto_create_threshold or current["alert_auto_create_threshold"],
            "notes": payload.notes if payload.notes is not None else current.get("notes"),
            "updated_at": utc_now(),
            "updated_by": actor["email"],
        }
        self.sys_repo.collection.update_one({"key": "global"}, {"$set": fields}, upsert=True)
        self.audit.record(
            action="admin.settings_update",
            resource_type="system_settings",
            resource_id="global",
            actor=actor,
            details=fields,
        )
        return self.get_settings()
