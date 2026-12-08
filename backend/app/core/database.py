from __future__ import annotations
import dns.resolver
# Use Google DNS for MongoDB Atlas SRV resolution
_dns = dns.resolver.Resolver(configure=False)
_dns.nameservers = ["8.8.8.8", "8.8.4.4"]
_dns.timeout = 5
_dns.lifetime = 10
dns.resolver.default_resolver = _dns
import logging
from typing import Any, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_client: Optional[MongoClient] = None
_db_override: Optional[Database] = None


def set_database_override(db: Optional[Database]) -> None:
    """Used by automated tests to inject an isolated database instance."""
    global _db_override
    _db_override = db


def get_mongo_client() -> Optional[MongoClient]:
    global _client
    settings = get_settings()
    if not settings.MONGODB_URL:
        return None
    if _client is None:
        _client = MongoClient(
            settings.MONGODB_URL,
            serverSelectionTimeoutMS=settings.MONGO_TIMEOUT_MS,
            connectTimeoutMS=settings.MONGO_TIMEOUT_MS,
            tz_aware=True,
        )
    return _client


def close_mongo_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None


def ping_database() -> Tuple[bool, Optional[str]]:
    if _db_override is not None:
        return True, None
    client = get_mongo_client()
    if client is None:
        return False, "MONGODB_URL is not configured."
    try:
        client.admin.command("ping")
        return True, None
    except PyMongoError as exc:
        return False, str(exc)


def get_database_or_none() -> Optional[Database]:
    if _db_override is not None:
        return _db_override
    client = get_mongo_client()
    if client is None:
        return None
    settings = get_settings()
    return client[settings.DATABASE_NAME]


def get_db() -> Database:
    db = get_database_or_none()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is not configured. Set MONGODB_URL in backend/.env.",
        )
    ok, err = ping_database()
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"MongoDB connection unavailable: {err}",
        )
    return db


def ensure_indexes(db: Database) -> None:
    """Create indexes across all 13 collections safely."""
    try:
        db["users"].create_index([("email", ASCENDING)], unique=True)
        db["users"].create_index([("role", ASCENDING), ("status", ASCENDING)])

        db["refresh_tokens"].create_index([("token_hash", ASCENDING)], unique=True)
        db["refresh_tokens"].create_index([("user_id", ASCENDING), ("revoked", ASCENDING)])
        db["refresh_tokens"].create_index([("expires_at", ASCENDING)])

        db["email_verification_tokens"].create_index([("token_hash", ASCENDING)], unique=True)
        db["email_verification_tokens"].create_index([("user_id", ASCENDING)])

        db["password_reset_tokens"].create_index([("token_hash", ASCENDING)], unique=True)
        db["password_reset_tokens"].create_index([("user_id", ASCENDING)])

        db["observations"].create_index([("region", ASCENDING), ("observed_at", DESCENDING)])
        db["observations"].create_index([("recorded_by", ASCENDING), ("observed_at", DESCENDING)])

        db["assessments"].create_index([("region", ASCENDING), ("hazard_type", ASCENDING), ("assessed_at", DESCENDING)])
        db["assessments"].create_index([("risk_level", ASCENDING)])

        db["incidents"].create_index([("status", ASCENDING), ("reported_at", DESCENDING)])
        db["incidents"].create_index([("region", ASCENDING), ("hazard_type", ASCENDING)])
        db["incidents"].create_index([("reporter_id", ASCENDING)])

        db["alerts"].create_index([("status", ASCENDING), ("risk_level", ASCENDING), ("created_at", DESCENDING)])
        db["alerts"].create_index([("region", ASCENDING)])

        db["recommendations"].create_index([("hazard_type", ASCENDING), ("risk_level", ASCENDING)])

        db["response_actions"].create_index([("incident_id", ASCENDING), ("created_at", DESCENDING)])
        db["response_actions"].create_index([("alert_id", ASCENDING), ("created_at", DESCENDING)])

        db["audit_logs"].create_index([("created_at", DESCENDING)])
        db["audit_logs"].create_index([("actor_id", ASCENDING), ("action", ASCENDING)])

        db["notification_records"].create_index([("created_at", DESCENDING)])
        db["notification_records"].create_index([("recipient_email", ASCENDING)])

        db["system_settings"].create_index([("key", ASCENDING)], unique=True)
    except Exception as exc:  # pragma: no cover - defensive logging
        logger.warning("Index creation skipped or partially applied: %s", exc)


def serialize_doc(doc: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if doc is None:
        return None
    out = dict(doc)
    if "_id" in out:
        out["id"] = str(out.pop("_id"))
    return out
