from __future__ import annotations

from datetime import datetime
from typing import Dict

from pydantic import BaseModel


class AnalyticsSummaryOut(BaseModel):
    total_observations: int
    total_assessments: int
    total_alerts: int
    unacknowledged_alerts: int
    resolved_alerts: int
    total_incidents: int
    incident_status_counts: Dict[str, int]
    risk_distribution: Dict[str, int]
    hazard_distribution: Dict[str, int]
    alert_severity_distribution: Dict[str, int]
    last_updated_at: datetime
    data_basis: str = "persisted_mongodb_records"
