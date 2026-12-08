from __future__ import annotations

from typing import Any, Dict

from app.integrations.geographic.overpass_osrm import OverpassOSRMAdapter
from app.schemas.hospital import HospitalQueryRequest

HOSPITAL_DISCLAIMER = (
    "Facility listings come from OpenStreetMap Overpass. This system does NOT know live bed availability, "
    "emergency room capacity, specialist presence, or ambulance dispatch status. Verify independently."
)


class HospitalService:
    def __init__(self) -> None:
        self.adapter = OverpassOSRMAdapter()

    def find_nearby(self, query: HospitalQueryRequest) -> Dict[str, Any]:
        try:
            facilities = self.adapter.find_nearby_hospitals(
                latitude=query.latitude,
                longitude=query.longitude,
                radius_m=query.radius_m,
            )
            return {
                "facilities": facilities,
                "provider": "OpenStreetMap Overpass",
                "provider_available": True,
                "disclaimer": HOSPITAL_DISCLAIMER,
                "message": (
                    None
                    if facilities
                    else "No medical facilities found in OpenStreetMap within the selected radius."
                ),
            }
        except Exception as exc:
            return {
                "facilities": [],
                "provider": "OpenStreetMap Overpass",
                "provider_available": False,
                "disclaimer": HOSPITAL_DISCLAIMER,
                "message": f"External Overpass facility discovery unavailable: {exc}",
            }
