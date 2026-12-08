from __future__ import annotations

import pytest

from app.models.enums import UserRole
from app.services.observation_service import ObservationService
from app.integrations.seismic.usgs import USGSComCatAdapter
from tests.conftest import auth_headers_for, seed_verified_user
from app.utils.time_utils import utc_now


@pytest.fixture(autouse=True)
def disable_live_weather_in_workflow_tests(monkeypatch):
    # Keep workflow tests deterministic and offline; test the persisted-data fallback.
    def unavailable(*args, **kwargs):
        raise RuntimeError("Open-Meteo intentionally disabled in this test.")

    monkeypatch.setattr(ObservationService, "collect_open_meteo_weather", unavailable)


def test_empty_database_analytics_and_unknown_assessment(client, mock_db):
    seed_verified_user(mock_db, "env@test.org", "EnvPass#2026!", UserRole.ENVIRONMENTAL_OFFICER)
    env_h = auth_headers_for(client, "env@test.org", "EnvPass#2026!")

    # Empty analytics returns zeros without fabricated data
    summary = client.get("/api/v1/analytics/summary", headers=env_h)
    assert summary.status_code == 200
    body = summary.json()
    assert body["total_observations"] == 0
    assert body["total_assessments"] == 0
    assert body["total_alerts"] == 0
    assert body["total_incidents"] == 0

    # Assessment without stored observations yields unknown/insufficient_evidence
    run_res = client.post(
        "/api/v1/assessments/run",
        json={
            "region": "Mysuru",
            "latitude": 12.2958,
            "longitude": 76.6394,
            "hazard_types": ["flood"],
            "lookback_hours": 24,
        },
        headers=env_h,
    )
    assert run_res.status_code == 200
    asmt = run_res.json()[0]
    assert asmt["risk_level"] == "unknown"
    assert asmt["risk_score"] is None
    assert asmt["model_status"] == "insufficient_evidence"


def test_assessment_collects_live_weather_before_scoring(client, mock_db, monkeypatch):
    seed_verified_user(mock_db, "live-env@test.org", "EnvPass#2026!", UserRole.ENVIRONMENTAL_OFFICER)
    headers = auth_headers_for(client, "live-env@test.org", "EnvPass#2026!")
    calls = []

    def fake_collect(self, region, latitude, longitude, actor):
        calls.append((region, latitude, longitude, actor["id"]))
        return self.repo.insert_one(
            {
                "region": region,
                "latitude": latitude,
                "longitude": longitude,
                "observation_type": "weather_model_snapshot",
                "observed_at": utc_now(),
                "source": "Open-Meteo test adapter",
                "source_type": "weather_model",
                "quality_status": "estimated_model",
                "temperature_c": 24.0,
                "humidity_pct": 85.0,
                "rainfall_mm": 20.0,
                "wind_speed_kmh": 12.0,
                "pressure_hpa": 1008.0,
                "created_at": utc_now(),
            }
        )

    monkeypatch.setattr(ObservationService, "collect_open_meteo_weather", fake_collect)

    response = client.post(
        "/api/v1/assessments/run",
        json={
            "region": "Bengaluru",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "hazard_types": ["flood"],
            "lookback_hours": 24,
        },
        headers=headers,
    )

    assert response.status_code == 200, response.text
    assert len(calls) == 1
    assert calls[0][:3] == ("Bengaluru", 12.9716, 77.5946)
    assert mock_db["observations"].count_documents({"source": "Open-Meteo test adapter"}) == 1
    assert response.json()[0]["risk_level"] != "unknown"


def test_usgs_nearby_events_endpoint_returns_post_event_data(client, mock_db, monkeypatch):
    seed_verified_user(mock_db, "seismic-env@test.org", "EnvPass#2026!", UserRole.ENVIRONMENTAL_OFFICER)
    headers = auth_headers_for(client, "seismic-env@test.org", "EnvPass#2026!")

    def fake_events(self, latitude, longitude, radius_km):
        assert latitude == 12.9716
        assert longitude == 77.5946
        assert radius_km == 100
        return {
            "events": [
                {
                    "id": "usgs-test-event",
                    "magnitude": 3.2,
                    "place": "Test event location",
                    "latitude": 13.0,
                    "longitude": 77.6,
                    "depth_km": 10.0,
                    "distance_km": 4.5,
                    "occurred_at": utc_now(),
                    "url": "https://earthquake.usgs.gov/",
                    "tsunami": False,
                    "felt": None,
                    "alert": None,
                }
            ],
            "provider": "USGS ComCat all-day GeoJSON",
            "queried_at": utc_now(),
            "feed_generated_at": 1234567890,
        }

    monkeypatch.setattr(USGSComCatAdapter, "find_nearby_events", fake_events)
    response = client.post(
        "/api/v1/data-sources/usgs/earthquakes/nearby",
        json={"latitude": 12.9716, "longitude": 77.5946},
        headers=headers,
    )

    assert response.status_code == 200, response.text
    assert response.json()["provider"] == "USGS ComCat all-day GeoJSON"
    assert response.json()["events"][0]["id"] == "usgs-test-event"


def test_observation_assessment_alert_incident_and_analytics_flow(client, mock_db):
    seed_verified_user(mock_db, "admin@test.org", "AdminPass#2026", UserRole.ADMIN)
    seed_verified_user(mock_db, "ops@test.org", "OpsPass#2026!", UserRole.OPERATOR)
    seed_verified_user(mock_db, "env@test.org", "EnvPass#2026!", UserRole.ENVIRONMENTAL_OFFICER)
    seed_verified_user(mock_db, "cit@test.org", "CitPass#2026!", UserRole.CITIZEN)

    admin_h = auth_headers_for(client, "admin@test.org", "AdminPass#2026")
    ops_h = auth_headers_for(client, "ops@test.org", "OpsPass#2026!")
    env_h = auth_headers_for(client, "env@test.org", "EnvPass#2026!")
    cit_h = auth_headers_for(client, "cit@test.org", "CitPass#2026!")

    # 1. Create observation with high rainfall -> triggers high/critical baseline alert
    obs_res = client.post(
        "/api/v1/observations",
        json={
            "region": "Wayanad",
            "latitude": 11.6854,
            "longitude": 76.132,
            "temperature_c": 23.0,
            "humidity_pct": 94.0,
            "rainfall_mm": 48.0,
            "wind_speed_kmh": 30.0,
        },
        headers=env_h,
    )
    assert obs_res.status_code == 201
    assert obs_res.json()["quality_status"] == "unverified_manual"

    # 2. Run landslide assessment
    asmt_res = client.post(
        "/api/v1/assessments/run",
        json={
            "region": "Wayanad",
            "latitude": 11.6854,
            "longitude": 76.132,
            "hazard_types": ["landslide", "earthquake"],
            "lookback_hours": 24,
        },
        headers=env_h,
    )
    assert asmt_res.status_code == 200
    results = asmt_res.json()
    assert results[0]["risk_level"] == "critical"
    assert results[0]["assessment_method"] == "rule_based_baseline"
    # Earthquake strictly remains unknown/untrained
    assert results[1]["risk_level"] == "unknown"
    assert results[1]["risk_score"] is None

    # 3. Alert was persisted and can be acknowledged by operator (not citizen)
    alerts_res = client.get("/api/v1/alerts", headers=ops_h)
    assert alerts_res.status_code == 200
    assert alerts_res.json()["total"] == 1
    alert_id = alerts_res.json()["items"][0]["id"]

    assert client.patch(f"/api/v1/alerts/{alert_id}/acknowledge", headers=cit_h).status_code == 403
    ack_res = client.patch(f"/api/v1/alerts/{alert_id}/acknowledge", headers=ops_h)
    assert ack_res.status_code == 200
    assert ack_res.json()["acknowledged"] is True

    # 4. Citizen submits incident, operator updates status & adds response action
    inc_res = client.post(
        "/api/v1/incidents",
        json={
            "hazard_type": "landslide",
            "region": "Wayanad",
            "latitude": 11.689,
            "longitude": 76.135,
            "severity": "high",
            "description": "Mudslide debris blocking mountain approach road.",
        },
        headers=cit_h,
    )
    assert inc_res.status_code == 201
    inc_id = inc_res.json()["id"]
    assert inc_res.json()["status"] == "submitted"

    # Citizen cannot update incident status
    assert (
        client.patch(
            f"/api/v1/incidents/{inc_id}/status",
            json={"status": "verified"},
            headers=cit_h,
        ).status_code
        == 403
    )

    upd_res = client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={"status": "verified", "response_note": "Confirmed by district field unit."},
        headers=ops_h,
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "verified"
    assert len(upd_res.json()["timeline"]) == 2

    # 5. Analytics reflects real persisted counts
    ana = client.get("/api/v1/analytics/summary", headers=admin_h).json()
    assert ana["total_observations"] == 1
    assert ana["total_assessments"] == 2
    assert ana["total_alerts"] == 1
    assert ana["unacknowledged_alerts"] == 0
    assert ana["total_incidents"] == 1
    assert ana["incident_status_counts"]["verified"] == 1

    # 6. Audit logs persisted
    logs = client.get("/api/v1/admin/audit-logs", headers=admin_h)
    assert logs.status_code == 200
    assert logs.json()["total"] >= 5
