from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

from app.core.config import get_settings
from app.integrations.geographic.overpass_osrm import haversine_km
from app.utils.time_utils import utc_now


class USGSComCatAdapter:
    """Read-only nearby post-event earthquake discovery using the USGS public GeoJSON feed."""

    FEED_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"

    def find_nearby_events(
        self,
        latitude: float,
        longitude: float,
        radius_km: float,
    ) -> Dict[str, Any]:
        settings = get_settings()
        if not settings.USGS_FEED_ENABLED:
            raise RuntimeError("USGS seismic feed is disabled (USGS_FEED_ENABLED=false).")

        with httpx.Client(timeout=15.0, headers={"User-Agent": "AegisGridAI/1.0"}) as client:
            response = client.get(self.FEED_URL)
            response.raise_for_status()
            payload = response.json()

        events: List[Dict[str, Any]] = []
        for feature in payload.get("features", []):
            geometry = feature.get("geometry") or {}
            coordinates = geometry.get("coordinates") or []
            if len(coordinates) < 3:
                continue

            event_lon, event_lat, depth_km = coordinates[:3]
            distance = haversine_km(latitude, longitude, float(event_lat), float(event_lon))
            if distance > radius_km:
                continue

            props = feature.get("properties") or {}
            timestamp_ms = props.get("time")
            if timestamp_ms is None:
                continue
            occurred_at = datetime.fromtimestamp(float(timestamp_ms) / 1000.0, tz=timezone.utc)

            events.append(
                {
                    "id": str(feature.get("id") or ""),
                    "magnitude": props.get("mag"),
                    "place": props.get("place") or "Location not supplied by USGS",
                    "latitude": float(event_lat),
                    "longitude": float(event_lon),
                    "depth_km": float(depth_km),
                    "distance_km": distance,
                    "occurred_at": occurred_at,
                    "url": props.get("url"),
                    "tsunami": bool(props.get("tsunami", 0)),
                    "felt": props.get("felt"),
                    "alert": props.get("alert"),
                }
            )

        events.sort(key=lambda item: (item["occurred_at"], item["distance_km"]), reverse=True)
        return {
            "events": events,
            "provider": "USGS ComCat all-day GeoJSON",
            "queried_at": utc_now(),
            "feed_generated_at": payload.get("metadata", {}).get("generated"),
        }
