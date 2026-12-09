from __future__ import annotations


def test_hospital_discovery_is_public_read_only(client, monkeypatch):
    from app.services.hospital_service import HospitalService

    def fake_find_nearby(self, query):
        assert query.latitude == 12.9716
        assert query.longitude == 77.5946
        return {
            "facilities": [],
            "provider": "OpenStreetMap Overpass",
            "provider_available": True,
            "disclaimer": "Public OpenStreetMap facility data; verify independently.",
            "message": "No facilities in test fixture.",
        }

    monkeypatch.setattr(HospitalService, "find_nearby", fake_find_nearby)
    response = client.post(
        "/api/v1/hospitals/nearby",
        json={"latitude": 12.9716, "longitude": 77.5946, "radius_m": 10000},
    )

    assert response.status_code == 200, response.text
    assert response.json()["provider_available"] is True
