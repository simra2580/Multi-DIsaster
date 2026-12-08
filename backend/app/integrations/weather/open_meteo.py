from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict, Optional

import httpx

from app.core.config import get_settings
from app.utils.time_utils import utc_now


class WeatherProviderAdapter(ABC):
    """Contract for external weather & air-quality API integrations."""

    @abstractmethod
    def collect_current_weather(self, region: str, latitude: float, longitude: float) -> Dict[str, Any]:
        ...

    @abstractmethod
    def collect_air_quality(self, region: str, latitude: float, longitude: float) -> Dict[str, Any]:
        ...


class OpenMeteoAdapter(WeatherProviderAdapter):
    """HTTPX adapter for Open-Meteo weather-model and air-quality estimates."""

    WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
    AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

    def collect_current_weather(self, region: str, latitude: float, longitude: float) -> Dict[str, Any]:
        settings = get_settings()
        if not settings.OPEN_METEO_ENABLED:
            raise RuntimeError("Open-Meteo integration is disabled (OPEN_METEO_ENABLED=false).")

        params = {
            "latitude": latitude,
            "longitude": longitude,
            "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,surface_pressure",
            "timezone": "UTC",
        }
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(self.WEATHER_URL, params=params)
            resp.raise_for_status()
            payload = resp.json()

        current = payload.get("current") or {}
        return {
            "region": region,
            "latitude": latitude,
            "longitude": longitude,
            "observation_type": "weather_model_snapshot",
            "observed_at": utc_now(),
            "source": "Open-Meteo Weather API (Model Estimate)",
            "source_type": "weather_model",
            "source_reference": self.WEATHER_URL,
            "quality_status": "estimated_model",
            "temperature_c": current.get("temperature_2m"),
            "humidity_pct": current.get("relative_humidity_2m"),
            "rainfall_mm": current.get("precipitation"),
            "wind_speed_kmh": current.get("wind_speed_10m"),
            "pressure_hpa": current.get("surface_pressure"),
            "notes": "Model-derived atmospheric estimate from Open-Meteo; not a physical IoT sensor.",
            "metadata": {"provider_time": current.get("time")},
        }

    def collect_air_quality(self, region: str, latitude: float, longitude: float) -> Dict[str, Any]:
        settings = get_settings()
        if not settings.OPEN_METEO_ENABLED:
            raise RuntimeError("Open-Meteo integration is disabled (OPEN_METEO_ENABLED=false).")

        params = {
            "latitude": latitude,
            "longitude": longitude,
            "current": "us_aqi,pm2_5,pm10",
            "timezone": "UTC",
        }
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(self.AIR_QUALITY_URL, params=params)
            resp.raise_for_status()
            payload = resp.json()

        current = payload.get("current") or {}
        return {
            "region": region,
            "latitude": latitude,
            "longitude": longitude,
            "observation_type": "air_quality_model_snapshot",
            "observed_at": utc_now(),
            "source": "Open-Meteo Air Quality API (Model Estimate)",
            "source_type": "air_quality_model",
            "source_reference": self.AIR_QUALITY_URL,
            "quality_status": "estimated_model",
            "aqi": current.get("us_aqi"),
            "pm25": current.get("pm2_5"),
            "pm10": current.get("pm10"),
            "notes": "Model-derived air quality estimate from Open-Meteo.",
            "metadata": {"provider_time": current.get("time")},
        }


def get_external_feed_status() -> Dict[str, Optional[str]]:
    settings = get_settings()
    return {
        "open_meteo": "enabled" if settings.OPEN_METEO_ENABLED else "disabled",
        "usgs_seismic": "enabled_post_event_only" if settings.USGS_FEED_ENABLED else "disabled",
        "nasa_firms": "configured" if settings.NASA_FIRMS_MAP_KEY.strip() else "unconfigured_api_key_required",
        "physical_iot_sensors": "pending_integration",
    }
