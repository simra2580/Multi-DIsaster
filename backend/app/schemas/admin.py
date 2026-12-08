from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class AuditLogOut(BaseModel):
    id: str
    actor_id: Optional[str] = None
    actor_email: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Dict[str, Any] = Field(default_factory=dict)
    ip_address: Optional[str] = None
    created_at: datetime


class IntegrationStatusOut(BaseModel):
    key: str
    name: str
    owner_team: str
    configured: bool
    status: str
    notes: str


class SystemSettingsOut(BaseModel):
    key: str = "global"
    default_lookback_hours: int = 24
    require_email_verification: bool = True
    alert_auto_create_threshold: str = "high"
    notes: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None


class SystemSettingsUpdate(BaseModel):
    default_lookback_hours: Optional[int] = Field(default=None, ge=1, le=720)
    alert_auto_create_threshold: Optional[str] = Field(default=None, pattern="^(moderate|high|critical)$")
    notes: Optional[str] = Field(default=None, max_length=500)


class AdminOverviewOut(BaseModel):
    database_connected: bool
    environment: str
    total_users: int
    pending_approval_users: int
    unverified_users: int
    total_audit_logs: int
    integrations: List[IntegrationStatusOut]
