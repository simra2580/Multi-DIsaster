from __future__ import annotations

from typing import Dict

from pymongo.database import Database

from app.models.enums import AlertStatus, HazardType, IncidentStatus, RiskLevel
from app.utils.time_utils import utc_now


class AnalyticsService:
    """Computes real analytics directly from stored MongoDB documents."""

    def __init__(self, db: Database) -> None:
        self.db = db

    def get_summary(self) -> Dict:
        total_observations = self.db["observations"].count_documents({})
        total_assessments = self.db["assessments"].count_documents({})
        total_alerts = self.db["alerts"].count_documents({})
        unack_alerts = self.db["alerts"].count_documents({"acknowledged": False})
        resolved_alerts = self.db["alerts"].count_documents({"status": AlertStatus.RESOLVED.value})
        total_incidents = self.db["incidents"].count_documents({})

        risk_distribution = {lvl.value: 0 for lvl in RiskLevel}
        for doc in self.db["assessments"].find({}, {"risk_level": 1}):
            lvl = doc.get("risk_level", RiskLevel.UNKNOWN.value)
            risk_distribution[lvl] = risk_distribution.get(lvl, 0) + 1

        hazard_distribution = {h.value: 0 for h in HazardType}
        for doc in self.db["assessments"].find({}, {"hazard_type": 1}):
            hz = doc.get("hazard_type")
            if hz:
                hazard_distribution[hz] = hazard_distribution.get(hz, 0) + 1

        incident_status_counts = {s.value: 0 for s in IncidentStatus}
        for doc in self.db["incidents"].find({}, {"status": 1}):
            st = doc.get("status", IncidentStatus.SUBMITTED.value)
            incident_status_counts[st] = incident_status_counts.get(st, 0) + 1

        alert_severity_distribution = {lvl.value: 0 for lvl in RiskLevel}
        for doc in self.db["alerts"].find({}, {"risk_level": 1}):
            sev = doc.get("risk_level", RiskLevel.UNKNOWN.value)
            alert_severity_distribution[sev] = alert_severity_distribution.get(sev, 0) + 1

        return {
            "total_observations": total_observations,
            "total_assessments": total_assessments,
            "total_alerts": total_alerts,
            "unacknowledged_alerts": unack_alerts,
            "resolved_alerts": resolved_alerts,
            "total_incidents": total_incidents,
            "incident_status_counts": incident_status_counts,
            "risk_distribution": risk_distribution,
            "hazard_distribution": hazard_distribution,
            "alert_severity_distribution": alert_severity_distribution,
            "last_updated_at": utc_now(),
            "data_basis": "persisted_mongodb_records",
        }
