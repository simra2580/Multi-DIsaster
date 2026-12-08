from __future__ import annotations

import os
import pytest
import mongomock
from fastapi.testclient import TestClient

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-secret-key-at-least-32-chars-long-0001")
os.environ.setdefault("REQUIRE_EMAIL_VERIFICATION", "true")

from app.core.database import ensure_indexes, set_database_override
from app.core.security import auth_rate_limiter, hash_password
from app.main import app
from app.models.enums import AccountStatus, UserRole
from app.utils.time_utils import utc_now


@pytest.fixture()
def mock_db():
    client = mongomock.MongoClient()
    db = client["disaster_intelligence_test"]
    ensure_indexes(db)
    set_database_override(db)
    auth_rate_limiter.reset()
    yield db
    set_database_override(None)


@pytest.fixture()
def client(mock_db):
    with TestClient(app) as c:
        yield c


def seed_verified_user(db, email: str, password: str, role: UserRole, full_name: str = "Test User") -> dict:
    now = utc_now()
    doc = {
        "email": email.lower(),
        "full_name": full_name,
        "phone_number": "+91-9876543210",
        "organization": "Test Org",
        "designation": "Tester",
        "password_hash": hash_password(password),
        "role": role.value,
        "status": AccountStatus.ACTIVE.value,
        "email_verified": True,
        "email_verified_at": now,
        "region": "Bengaluru",
        "accepted_terms": True,
        "accepted_terms_at": now,
        "theme_preference": "dark",
        "reduced_motion": False,
        "created_at": now,
        "updated_at": now,
    }
    res = db["users"].insert_one(doc)
    doc["id"] = str(res.inserted_id)
    return doc


def auth_headers_for(client: TestClient, email: str, password: str) -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
