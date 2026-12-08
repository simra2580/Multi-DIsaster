from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List

from app.core.config import get_settings
from app.models.enums import HazardType


class HazardModelAdapter(ABC):
    """Contract for the AI/ML team to attach trained models and explainers."""

    @abstractmethod
    def is_ready(self, hazard: HazardType) -> bool:
        ...

    @abstractmethod
    def predict(self, hazard: HazardType, features: Dict[str, Any]) -> Dict[str, Any]:
        ...


class ArtifactGatedMLRegistry(HazardModelAdapter):
    """
    Checks `MODEL_ARTIFACT_DIR` for validated model artifacts per hazard.
    Never invents predictions or SHAP values when artifacts are absent.
    """

    HAZARD_SOURCE_METADATA: Dict[HazardType, Dict[str, Any]] = {
        HazardType.FLOOD: {
            "configured_live_sources": ["Open-Meteo Weather (Precipitation, Humidity)"],
            "missing_live_features": ["River/Lake Water Level Gauge", "Upstream Discharge", "Soil Saturation"],
            "notes": "No validated flood ML artifact bundled; rule-based baseline available when authorized.",
        },
        HazardType.LANDSLIDE: {
            "configured_live_sources": ["Open-Meteo Weather (Rainfall, Humidity)"],
            "missing_live_features": ["DEM Slope Gradient", "Volumetric Soil Moisture", "Lithology Index"],
            "notes": "No validated landslide ML artifact bundled; awaiting geotechnical dataset & training.",
        },
        HazardType.CYCLONE: {
            "configured_live_sources": ["Open-Meteo Surface Wind & MSL Pressure"],
            "missing_live_features": ["Official Cyclone Best-Track Cone", "Sea Surface Temperature", "Storm Surge"],
            "notes": "No validated cyclone ML artifact bundled; surface weather proxies only.",
        },
        HazardType.EARTHQUAKE: {
            "configured_live_sources": ["USGS ComCat Post-Event Contract"],
            "missing_live_features": ["Site Vs30 Amplification", "Building Fragility Exposure"],
            "notes": "Strictly post-event shaking impact contract; never forecasts future earthquakes.",
        },
        HazardType.WILDFIRE: {
            "configured_live_sources": ["Open-Meteo Temp/Humidity/Wind", "Open-Meteo AQI/PM2.5"],
            "missing_live_features": ["NASA FIRMS Active Hotspots (API Key Required)", "Fuel Moisture Index"],
            "notes": "No validated wildfire ML artifact bundled; fire-weather baseline supported.",
        },
        HazardType.DROUGHT: {
            "configured_live_sources": ["Open-Meteo Temperature & Precipitation"],
            "missing_live_features": ["Satellite NDVI Vegetation Anomaly", "Reservoir Storage %"],
            "notes": "No validated drought ML artifact bundled; multi-week archive required for SPI/SPEI.",
        },
    }

    def _artifact_path(self, hazard: HazardType) -> Path:
        settings = get_settings()
        return Path(settings.MODEL_ARTIFACT_DIR) / f"{hazard.value}_model.joblib"

    def is_ready(self, hazard: HazardType) -> bool:
        settings = get_settings()
        if not settings.MODEL_ENABLED:
            return False
        path = self._artifact_path(hazard)
        return path.exists() and path.is_file() and path.stat().st_size > 0

    def predict(self, hazard: HazardType, features: Dict[str, Any]) -> Dict[str, Any]:
        if not self.is_ready(hazard):
            raise RuntimeError(
                f"No validated trained ML artifact exists for hazard '{hazard.value}'."
            )
        raise NotImplementedError(
            "AI/ML team integration hook: load validated artifact and return calibrated score + explanations."
        )

    def list_statuses(self) -> List[Dict[str, Any]]:
        statuses: List[Dict[str, Any]] = []
        for hazard in HazardType:
            meta = self.HAZARD_SOURCE_METADATA[hazard]
            present = self._artifact_path(hazard).exists()
            ready = self.is_ready(hazard)
            statuses.append(
                {
                    "hazard_type": hazard,
                    "artifact_present": present,
                    "artifact_valid": ready,
                    "status": "ready" if ready else "untrained",
                    "model_version": "ml-artifact-v1" if ready else None,
                    "last_evaluated_at": None,
                    "configured_live_sources": meta["configured_live_sources"],
                    "missing_live_features": meta["missing_live_features"],
                    "notes": meta["notes"],
                }
            )
        return statuses
