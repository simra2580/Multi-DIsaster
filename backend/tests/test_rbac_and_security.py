from __future__ import annotations

from app.models.enums import UserRole
from tests.conftest import auth_headers_for, seed_verified_user


def test_protected_routes_reject_anonymous_requests(client):
    assert client.get("/api/v1/observations").status_code == 401
    assert client.get("/api/v1/assessments").status_code == 401
    assert client.get("/api/v1/incidents").status_code == 401
    assert client.get("/api/v1/alerts").status_code == 401
    assert client.get("/api/v1/analytics/summary").status_code == 401
    assert client.get("/api/v1/admin/overview").status_code == 401


def test_role_based_access_control_enforcement(client, mock_db):
    seed_verified_user(mock_db, "admin@test.org", "AdminPass#2026", UserRole.ADMIN)
    seed_verified_user(mock_db, "ops@test.org", "OpsPass#2026!", UserRole.OPERATOR)
    seed_verified_user(mock_db, "env@test.org", "EnvPass#2026!", UserRole.ENVIRONMENTAL_OFFICER)
    seed_verified_user(mock_db, "cit@test.org", "CitPass#2026!", UserRole.CITIZEN)

    admin_h = auth_headers_for(client, "admin@test.org", "AdminPass#2026")
    ops_h = auth_headers_for(client, "ops@test.org", "OpsPass#2026!")
    env_h = auth_headers_for(client, "env@test.org", "EnvPass#2026!")
    cit_h = auth_headers_for(client, "cit@test.org", "CitPass#2026!")

    # Admin-only endpoints blocked for non-admins
    assert client.get("/api/v1/admin/overview", headers=cit_h).status_code == 403
    assert client.get("/api/v1/admin/overview", headers=ops_h).status_code == 403
    assert client.get("/api/v1/admin/overview", headers=env_h).status_code == 403
    assert client.get("/api/v1/admin/overview", headers=admin_h).status_code == 200

    # Observation creation: allowed for admin and environmental_officer; forbidden for citizen and operator
    obs_payload = {
        "region": "Bengaluru",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "temperature_c": 26.5,
        "humidity_pct": 78,
        "rainfall_mm": 12.0,
    }
    assert client.post("/api/v1/observations", json=obs_payload, headers=cit_h).status_code == 403
    assert client.post("/api/v1/observations", json=obs_payload, headers=ops_h).status_code == 403
    assert client.post("/api/v1/observations", json=obs_payload, headers=env_h).status_code == 201

    # Assessment execution: blocked for citizen
    assess_payload = {
        "region": "Bengaluru",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "hazard_types": ["flood"],
        "lookback_hours": 24,
    }
    assert client.post("/api/v1/assessments/run", json=assess_payload, headers=cit_h).status_code == 403
    assert client.post("/api/v1/assessments/run", json=assess_payload, headers=ops_h).status_code == 200
