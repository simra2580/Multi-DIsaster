from __future__ import annotations

from typing import Any, Dict

from fastapi import HTTPException, status
from pymongo.database import Database

from app.integrations.geographic.overpass_osrm import OverpassOSRMAdapter
from app.repositories.base import BaseRepository
from app.schemas.route import RouteEstimateRequest
from app.utils.time_utils import utc_now

ROUTE_WARNINGS = [
    "Public OSRM routing does NOT avoid active disaster zones, floodwater, landslides, or road closures.",
    "avoid_points constraints are not yet enforced by the public OSRM adapter.",
    "Never treat an estimated route as verified safe or hazard-free.",
]


class RouteService:
    def __init__(self, db: Database) -> None:
        self.adapter = OverpassOSRMAdapter()
        self.history_repo = BaseRepository(db, "route_requests")

    def estimate(self, payload: RouteEstimateRequest, actor: Dict[str, Any]) -> Dict[str, Any]:
        try:
            res = self.adapter.estimate_route(
                origin_lat=payload.origin_lat,
                origin_lon=payload.origin_lon,
                destination_lat=payload.destination_lat,
                destination_lon=payload.destination_lon,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"OSRM route estimation unavailable: {exc}",
            ) from exc

        now = utc_now()
        warnings = list(ROUTE_WARNINGS)
        if payload.avoid_points:
            warnings.append(
                f"{len(payload.avoid_points)} avoid_point(s) submitted; hazard-aware edge avoidance is pending backend routing integration."
            )

        record = self.history_repo.insert_one(
            {
                "requested_by": actor["id"],
                "origin": {
                    "label": payload.origin_label or "Origin",
                    "latitude": payload.origin_lat,
                    "longitude": payload.origin_lon,
                },
                "destination": {
                    "label": payload.destination_label or "Destination",
                    "latitude": payload.destination_lat,
                    "longitude": payload.destination_lon,
                },
                "distance_km": res["distance_km"],
                "duration_minutes": res["duration_minutes"],
                "provider": res["provider"],
                "hazard_avoidance_active": False,
                "computed_at": now,
                "created_at": now,
            }
        )

        return {
            "id": record["id"],
            "origin": record["origin"],
            "destination": record["destination"],
            "distance_km": res["distance_km"],
            "duration_minutes": res["duration_minutes"],
            "coordinates": res["coordinates"],
            "steps": res["steps"],
            "provider": res["provider"],
            "provider_available": True,
            "hazard_avoidance_active": False,
            "warnings": warnings,
            "computed_at": now,
        }
