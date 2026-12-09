from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np

from app.core.config import get_settings
from app.models.enums import HazardType


class HazardModelAdapter(ABC):
    """Contract for validated hazard models and their local explanations."""

    @abstractmethod
    def is_ready(self, hazard: HazardType) -> bool:
        ...

    @abstractmethod
    def predict(self, hazard: HazardType, features: Dict[str, Any]) -> Dict[str, Any]:
        ...


class ArtifactGatedMLRegistry(HazardModelAdapter):
    """
    Loads hazard-specific Random Forest artifacts and computes local TreeSHAP
    explanations against a training-only background sample. Artifacts created
    by older training scripts without a SHAP background are not marked ready.
    """

    HAZARD_SOURCE_METADATA: Dict[HazardType, Dict[str, Any]] = {
        HazardType.FLOOD: {
            "configured_live_sources": ["Open-Meteo Weather (Precipitation, Humidity)"],
            "missing_live_features": ["River/Lake Water Level Gauge", "Upstream Discharge", "Soil Saturation"],
            "notes": "SHAP-ready flood model requires labelled flood outcomes and hydrological features.",
        },
        HazardType.LANDSLIDE: {
            "configured_live_sources": ["Open-Meteo Weather (Rainfall, Humidity)"],
            "missing_live_features": ["DEM Slope Gradient", "Volumetric Soil Moisture", "Lithology Index"],
            "notes": "SHAP-ready landslide model requires labelled landslide outcomes and terrain features.",
        },
        HazardType.CYCLONE: {
            "configured_live_sources": ["Open-Meteo Surface Wind & MSL Pressure"],
            "missing_live_features": ["Official Cyclone Best-Track Cone", "Sea Surface Temperature", "Storm Surge"],
            "notes": "Surface weather proxies alone do not represent a complete cyclone impact model.",
        },
        HazardType.EARTHQUAKE: {
            "configured_live_sources": ["USGS ComCat Post-Event Contract"],
            "missing_live_features": ["Site Vs30 Amplification", "Building Fragility Exposure"],
            "notes": "Strictly post-event shaking impact; never forecasts future earthquakes.",
        },
        HazardType.WILDFIRE: {
            "configured_live_sources": ["Open-Meteo Temp/Humidity/Wind", "Open-Meteo AQI/PM2.5"],
            "missing_live_features": ["NASA FIRMS Active Hotspots (API Key Required)", "Fuel Moisture Index"],
            "notes": "SHAP-ready wildfire model requires labelled fire outcomes and fuel/hotspot data.",
        },
        HazardType.DROUGHT: {
            "configured_live_sources": ["Open-Meteo Temperature & Precipitation"],
            "missing_live_features": ["Satellite NDVI Vegetation Anomaly", "Reservoir Storage %"],
            "notes": "Drought attribution needs multi-week/monthly precipitation and vegetation history.",
        },
    }

    def _artifact_path(self, hazard: HazardType) -> Path:
        settings = get_settings()
        return Path(settings.MODEL_ARTIFACT_DIR) / f"{hazard.value}_model.joblib"

    def _load_valid_artifact(self, hazard: HazardType) -> Dict[str, Any] | None:
        settings = get_settings()
        if not settings.MODEL_ENABLED:
            return None
        path = self._artifact_path(hazard)
        if not path.exists() or not path.is_file() or path.stat().st_size == 0:
            return None
        try:
            artifact = joblib.load(path)
            if not isinstance(artifact, dict):
                return None
            if artifact.get("hazard_type") != hazard.value:
                return None
            feature_names = artifact.get("feature_names") or []
            background = artifact.get("shap_background")
            model = artifact.get("model")
            if (
                not feature_names
                or background is None
                or len(background) < 2
                or not hasattr(model, "predict_proba")
            ):
                return None
            return artifact
        except Exception:
            return None

    def is_ready(self, hazard: HazardType) -> bool:
        return self._load_valid_artifact(hazard) is not None

    @staticmethod
    def _positive_class_shap_values(values: Any, class_index: int, feature_count: int) -> np.ndarray:
        """Normalize SHAP's legacy list and newer ndarray return formats."""
        if isinstance(values, list):
            selected = np.asarray(values[class_index])
            return selected[0].reshape(feature_count)
        array = np.asarray(values)
        if array.ndim == 3:
            if array.shape[-1] > class_index and array.shape[1] == feature_count:
                return array[0, :, class_index].reshape(feature_count)
            if array.shape[0] > class_index and array.shape[2] == feature_count:
                return array[class_index, 0, :].reshape(feature_count)
        if array.ndim == 2:
            return array[0].reshape(feature_count)
        raise ValueError(f"Unsupported SHAP output shape: {array.shape}")

    @staticmethod
    def _positive_class_base_value(base_values: Any, class_index: int) -> float:
        values = np.asarray(base_values, dtype=float).reshape(-1)
        return float(values[class_index] if values.size > 1 else values[0])

    def predict(self, hazard: HazardType, features: Dict[str, Any]) -> Dict[str, Any]:
        artifact = self._load_valid_artifact(hazard)
        if artifact is None:
            raise RuntimeError(
                f"No SHAP-ready trained artifact exists for hazard '{hazard.value}'. "
                "Retrain it with the current train_hazard_model.py script."
            )

        feature_names = artifact["feature_names"]
        missing = [name for name in feature_names if features.get(name) is None]
        if missing:
            raise ValueError(f"Missing model input features: {', '.join(missing)}")

        raw_row = np.asarray([[float(features[name]) for name in feature_names]], dtype=float)
        model = artifact["model"]
        classifier = model.named_steps.get("classifier") if hasattr(model, "named_steps") else model
        transformer = model[:-1] if hasattr(model, "named_steps") and "classifier" in model.named_steps else None
        row = transformer.transform(raw_row) if transformer is not None else raw_row

        classes = list(getattr(classifier, "classes_", artifact.get("classes", [])))
        positive_class = artifact.get("positive_class", 1)
        if positive_class not in classes:
            raise ValueError(f"Positive class {positive_class!r} is not present in model classes.")
        class_index = classes.index(positive_class)
        probabilities = model.predict_proba(raw_row)[0]
        probability = float(probabilities[class_index])

        # SHAP is computed for this individual assessment, not inferred from
        # global impurity-based feature_importances_.
        import shap

        background_raw = np.asarray(artifact["shap_background"], dtype=float)
        if transformer is not None:
            background = transformer.transform(background_raw)
        else:
            background = background_raw
        explainer = shap.TreeExplainer(
            classifier,
            data=background,
            feature_perturbation="interventional",
            model_output="probability",
        )
        shap_values = explainer.shap_values(row, check_additivity=False)
        local_values = self._positive_class_shap_values(
            shap_values, class_index, len(feature_names)
        )
        base_value = self._positive_class_base_value(explainer.expected_value, class_index)

        magnitudes = np.abs(local_values)
        total_magnitude = float(magnitudes.sum())
        factors = []
        for index, name in enumerate(feature_names):
            contribution = float(local_values[index])
            weight = (
                float(magnitudes[index] / total_magnitude * 100.0)
                if total_magnitude > 0
                else 0.0
            )
            direction = "increasing" if contribution > 1e-9 else "decreasing" if contribution < -1e-9 else "neutral"
            factors.append({
                "feature": name,
                "label": name.replace("_", " ").title(),
                "observed_value": features[name],
                "threshold_reference": "Local SHAP contribution to positive-class probability",
                "contribution_weight": round(weight, 1),
                "impact": direction,
                "shap_value": round(contribution, 6),
                "explanation": (
                    f"This observation's {name.replace('_', ' ')} value "
                    f"{'increased' if contribution > 1e-9 else 'decreased' if contribution < -1e-9 else 'did not materially change'} "
                    f"the model output by {abs(contribution) * 100:.2f} percentage points relative to the SHAP baseline."
                ),
            })
        factors.sort(key=lambda item: abs(float(item["shap_value"])), reverse=True)

        reconstructed = base_value + float(local_values.sum())
        return {
            "risk_score": round(probability * 100.0, 1),
            "risk_level": "critical" if probability >= 0.75 else "high" if probability >= 0.55 else "moderate" if probability >= 0.30 else "low",
            "model_version": artifact.get("model_version", "aegisgrid-random-forest-shap-v2"),
            "model_status": "experimental_research",
            "deployment_ready": False,
            "evidence_coverage_pct": None,
            "contributing_factors": factors,
            "available_features": list(feature_names),
            "missing_features": [],
            "explanation_method": "TreeSHAP (local, interventional, positive-class probability)",
            "shap_base_value": round(base_value * 100.0, 3),
            "shap_output_value": round(reconstructed * 100.0, 3),
            "explanation_details": {
                "positive_class": positive_class,
                "positive_class_meaning": artifact.get("positive_class_meaning"),
                "baseline_probability_pct": round(base_value * 100.0, 3),
                "predicted_probability_pct": round(probability * 100.0, 3),
                "shap_reconstructed_probability_pct": round(reconstructed * 100.0, 3),
                "local_accuracy_note": "Baseline plus local SHAP contributions approximates the model's positive-class probability; small numerical differences may occur.",
            },
            "limitations": [
                "SHAP explains this fitted model's output; it does not establish causation or prove a disaster will occur.",
                "The positive class must be clearly defined in the training dataset and verified against held-out event labels.",
                "Explanations are only as reliable as the training data, feature quality, geography, time coverage and validation design.",
                "This research prototype is not a substitute for official warnings or emergency services.",
            ],
            "summary_explanation": (
                f"{hazard.value.title()} model estimated {probability * 100.0:.1f}% probability for the configured positive class. "
                f"TreeSHAP attributes this individual prediction relative to a {base_value * 100.0:.1f}% training-background baseline."
            ),
            "metrics": artifact.get("metrics", {}),
        }

    def list_statuses(self) -> List[Dict[str, Any]]:
        statuses: List[Dict[str, Any]] = []
        for hazard in HazardType:
            meta = self.HAZARD_SOURCE_METADATA[hazard]
            path = self._artifact_path(hazard)
            present = path.exists()
            ready = self.is_ready(hazard)
            statuses.append({
                "hazard_type": hazard,
                "artifact_present": present,
                "artifact_valid": ready,
                "status": "experimental" if ready else "untrained",
                "model_version": "aegisgrid-random-forest-shap-v2" if ready else None,
                "last_evaluated_at": None,
                "configured_live_sources": meta["configured_live_sources"],
                "missing_live_features": meta["missing_live_features"],
                "notes": (
                     "Experimental TreeSHAP research artifact. Not approved for live "
                     "disaster assessment: training features do not match the configured "
                     "live inputs, and held-out validation performance is weak."
                ) if ready else (
                     "No valid SHAP-ready model artifact. Train with a labelled, "
                     "leakage-checked dataset."
              ),
            })
        return statuses
