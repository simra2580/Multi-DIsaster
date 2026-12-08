from __future__ import annotations

from enum import Enum


class UserRole(str, Enum):
    ADMIN = "admin"
    OPERATOR = "operator"
    ENVIRONMENTAL_OFFICER = "environmental_officer"
    CITIZEN = "citizen"


class AccountStatus(str, Enum):
    PENDING_VERIFICATION = "pending_verification"
    PENDING_APPROVAL = "pending_approval"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    DISABLED = "disabled"


class HazardType(str, Enum):
    FLOOD = "flood"
    LANDSLIDE = "landslide"
    CYCLONE = "cyclone"
    EARTHQUAKE = "earthquake"
    WILDFIRE = "wildfire"
    DROUGHT = "drought"


class RiskLevel(str, Enum):
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"
    UNKNOWN = "unknown"


class ObservationSourceType(str, Enum):
    MANUAL_ENTRY = "manual_entry"
    WEATHER_MODEL = "weather_model"
    AIR_QUALITY_MODEL = "air_quality_model"
    SEISMIC_FEED = "seismic_feed"
    SATELLITE_FIRE = "satellite_fire"
    EXTERNAL_SENSOR = "external_sensor"


class ObservationQualityStatus(str, Enum):
    VALIDATED = "validated"
    UNVERIFIED_MANUAL = "unverified_manual"
    ESTIMATED_MODEL = "estimated_model"
    STALE = "stale"


class AssessmentMethod(str, Enum):
    RULE_BASED_BASELINE = "rule_based_baseline"
    ARTIFACT_GATED_ML = "artifact_gated_ml"
    UNAVAILABLE = "unavailable"


class IncidentStatus(str, Enum):
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    VERIFIED = "verified"
    ASSIGNED = "assigned"
    RESPONDING = "responding"
    RESOLVED = "resolved"
    REJECTED = "rejected"


class AlertStatus(str, Enum):
    ACTIVE = "active"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"
