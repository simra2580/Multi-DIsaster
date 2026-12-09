from __future__ import annotations

import math
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Tuple

import httpx

from app.core.config import get_settings
from app.utils.time_utils import utc_now


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


class GeographicProviderAdapter(ABC):
    """Contract for facility discovery & route estimation adapters."""

    @abstractmethod
    def find_nearby_hospitals(self, latitude: float, longitude: float, radius_m: int) -> List[Dict[str, Any]]:
        ...

    @abstractmethod
    def estimate_route(
        self,
        origin_lat: float,
        origin_lon: float,
        destination_lat: float,
        destination_lon: float,
    ) -> Dict[str, Any]:
        ...


class OverpassOSRMAdapter(GeographicProviderAdapter):
    """OpenStreetMap Overpass & OSRM HTTPX adapter. Never fabricates facilities or routes."""

    def find_nearby_hospitals(self, latitude: float, longitude: float, radius_m: int) -> List[Dict[str, Any]]:
        settings = get_settings()
        capped_radius = min(radius_m, settings.MAX_SEARCH_RADIUS_M)
        # OSM facilities are tagged inconsistently: many use amenity=*, while
        # others use healthcare=*. Include nodes, ways and relations, and allow
        # a larger result window so nearby pharmacies/doctors do not crowd out
        # hospital and clinic records in dense cities.
        query = f"""
        [out:json][timeout:15];
        (
          node["amenity"~"hospital|clinic|doctors|pharmacy"](around:{capped_radius},{latitude},{longitude});
          way["amenity"~"hospital|clinic|doctors|pharmacy"](around:{capped_radius},{latitude},{longitude});
          relation["amenity"~"hospital|clinic"](around:{capped_radius},{latitude},{longitude});
          node["healthcare"~"hospital|clinic|doctor|centre|pharmacy"](around:{capped_radius},{latitude},{longitude});
          way["healthcare"~"hospital|clinic|doctor|centre|pharmacy"](around:{capped_radius},{latitude},{longitude});
          relation["healthcare"~"hospital|clinic|centre"](around:{capped_radius},{latitude},{longitude});
        );
        out center 100;
        """
        # The default global Overpass endpoint has had a prolonged outage.
        # Prefer the non-profit global instance and the Asia regional mirror,
        # then try any deployment-specific primary/fallback URLs. Keep each
        # attempt bounded so sequential retries fit inside the frontend's
        # 65-second API timeout.
        fallback_urls = [
            item.strip()
            for item in settings.OVERPASS_FALLBACK_URLS_RAW.split(",")
            if item.strip()
        ]
        preferred_urls = [
            "https://overpass.private.coffee/api/interpreter",
            "https://ovp.dresel.systems/api-as/interpreter",
        ]
        endpoints = list(dict.fromkeys([
            *preferred_urls,
            settings.OVERPASS_URL,
            *fallback_urls,
        ]))
        data = None
        errors: List[str] = []
        with httpx.Client(
            timeout=httpx.Timeout(18.0, connect=5.0),
            headers={"User-Agent": "AegisGridAI/2.0 (OpenStreetMap facility discovery)"},
        ) as client:
            for endpoint in endpoints:
                try:
                    resp = client.post(endpoint, data={"data": query})
                    resp.raise_for_status()
                    data = resp.json()
                    if isinstance(data, dict) and "elements" in data:
                        break
                    raise ValueError("Overpass returned an unexpected JSON response")
                except (httpx.HTTPError, ValueError) as exc:
                    errors.append(f"{endpoint}: {exc}")

        if data is None or "elements" not in data:
            detail = " | ".join(errors) if errors else "no provider returned data"
            raise RuntimeError(f"All Overpass providers failed: {detail}")

        facilities: List[Dict[str, Any]] = []
        seen_ids: set[str] = set()
        now = utc_now()
        for el in data.get("elements", []):
            tags = el.get("tags") or {}
            el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            el_lon = el.get("lon") or (el.get("center") or {}).get("lon")
            if el_lat is None or el_lon is None:
                continue

            element_id = f"osm-{el.get('type', 'node')}-{el.get('id')}"
            if element_id in seen_ids:
                continue
            seen_ids.add(element_id)

            raw_category = tags.get("amenity") or tags.get("healthcare") or "hospital"
            category = "emergency_centre" if tags.get("emergency") == "yes" else raw_category
            if category in {"doctors", "doctor", "centre", "health_post"}:
                category = "clinic"
            if category not in {"hospital", "clinic", "emergency_centre", "pharmacy"}:
                category = "clinic"

            facilities.append(
                {
                    "id": element_id,
                    "name": tags.get("name") or f"Unnamed {category.replace('_', ' ').title()} (OSM)",
                    "category": category,
                    "latitude": float(el_lat),
                    "longitude": float(el_lon),
                    "distance_km": haversine_km(latitude, longitude, float(el_lat), float(el_lon)),
                    "address": tags.get("addr:full") or tags.get("addr:street"),
                    "phone": tags.get("phone") or tags.get("contact:phone"),
                    "osm_id": str(el.get("id")),
                    "data_source": "OpenStreetMap Overpass",
                    "last_updated": now,
                }
            )
        facilities.sort(key=lambda item: item["distance_km"])
        return facilities

    def estimate_route(
        self,
        origin_lat: float,
        origin_lon: float,
        destination_lat: float,
        destination_lon: float,
    ) -> Dict[str, Any]:
        settings = get_settings()
        base = settings.OSRM_BASE_URL.rstrip("/")
        url = (
            f"{base}/route/v1/driving/"
            f"{origin_lon},{origin_lat};{destination_lon},{destination_lat}"
        )
        params = {"overview": "full", "geometries": "geojson", "steps": "true"}
        with httpx.Client(timeout=12.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()

        routes = payload.get("routes") or []
        if not routes:
            raise RuntimeError("OSRM returned no drivable route between the selected coordinates.")

        best = routes[0]
        raw_coords = (best.get("geometry") or {}).get("coordinates") or []
        coordinates: List[Tuple[float, float]] = [(float(c[1]), float(c[0])) for c in raw_coords]
        steps = []
        for leg in best.get("legs", []):
            for st in leg.get("steps", [])[:25]:
                maneuver = st.get("maneuver") or {}
                name = st.get("name") or "road segment"
                m_type = maneuver.get("type", "continue").replace("_", " ").title()
                steps.append(
                    {
                        "instruction": f"{m_type} onto {name}",
                        "distance_m": float(st.get("distance", 0.0)),
                        "duration_s": float(st.get("duration", 0.0)),
                    }
                )

        return {
            "distance_km": round(float(best.get("distance", 0.0)) / 1000.0, 2),
            "duration_minutes": round(float(best.get("duration", 0.0)) / 60.0, 1),
            "coordinates": coordinates,
            "steps": steps,
            "provider": "OSRM Public Routing Service",
        }
