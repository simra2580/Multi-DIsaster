from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path

import joblib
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
        if not path.exists() or not path.is_file() or path.stat().st_size == 0:
            return False
        try:
            artifact = joblib.load(path)
            return (
                isinstance(artifact, dict)
                and artifact.get("hazard_type") == hazard.value
                and bool(artifact.get("feature_names"))
                and hasattr(artifact.get("model"), "predict_proba")
            )
        except Exception:
            # A present but unreadable or incompatible file is not a valid model.
            return False

    def predict(self, hazard: HazardType, features: Dict[str, Any]) -> Dict[str, Any]:
        if not self.is_ready(hazard):
            raise RuntimeError(
                f"No trained ML artifact exists for hazard '{hazard.value}'."
            )

        artifact = joblib.load(self._artifact_path(hazard))
        if not isinstance(artifact, dict) or "model" not in artifact:
            raise ValueError("Model artifact must be a dictionary containing a fitted 'model'.")
        feature_names = artifact.get("feature_names") or []
        if not feature_names:
            raise ValueError("Model artifact does not declare feature_names.")

        missing = [name for name in feature_names if features.get(name) is None]
        if missing:
            raise ValueError(f"Missing model input features: {', '.join(missing)}")

        row = [[float(features[name]) for name in feature_names]]
        model = artifact["model"]
        if not hasattr(model, "predict_proba"):
            raise ValueError("Model artifact must support predict_proba for risk scoring.")
        probabilities = model.predict_proba(row)[0]
        classes = list(getattr(model, "classes_", artifact.get("classes", [])))
        positive_class = artifact.get("positive_class", 1)
        if positive_class not in classes:
            raise ValueError(f"Positive class {positive_class!r} is not present in model classes.")
        probability = float(probabilities[classes.index(positive_class)])
        importances = artifact.get("feature_importances") or {}
        total_importance = sum(max(0.0, float(importances.get(name, 0.0))) for name in feature_names)

        factors = []
        for name in feature_names:
            importance = max(0.0, float(importances.get(name, 0.0)))
            relative = (importance / total_importance * 100.0) if total_importance else (100.0 / len(feature_names))
            factors.append({
                "feature": name,
                "label": name.replace("_", " ").title(),
                "observed_value": features[name],
                "threshold_reference": "Relative model feature importance; not a causal effect",
                "contribution_weight": round(relative, 1),
                "impact": "model_importance",
                "explanation": (
                    "This feature contributes to the fitted model's relative feature-importance ranking. "
                    "This is not SHAP, a causal effect, or a guarantee of disaster impact."
                ),
            })

        return {
            "risk_score": round(probability * 100.0, 1),
            "risk_level": "critical" if probability >= 0.75 else "high" if probability >= 0.55 else "moderate" if probability >= 0.30 else "low",
            "model_version": artifact.get("model_version", "random-forest-v1"),
            "model_status": "trained_model",
            "evidence_coverage_pct": 100.0,
            "contributing_factors": factors,
            "available_features": list(feature_names),
            "missing_features": [],
            "limitations": [
                "Score is the fitted model's estimated probability for the configured positive class, not a guaranteed disaster probability.",
                "Feature importance is global model importance, not SHAP or causal attribution.",
                "Use only after checking dataset provenance, geographic coverage, class balance, temporal leakage and held-out metrics.",
                "This research prototype is not a substitute for official warnings or emergency services.",
            ],
            "summary_explanation": (
                f"{hazard.value.title()} model estimated {probability * 100.0:.1f}% probability for the dataset's "
                f"configured positive class using {len(feature_names)} available features."
            ),
            "metrics": artifact.get("metrics", {}),
        }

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
