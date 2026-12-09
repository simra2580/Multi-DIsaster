from __future__ import annotations

from types import SimpleNamespace

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline

from app.integrations.ai.ml_registry import ArtifactGatedMLRegistry
from app.models.enums import HazardType


def test_tree_shap_returns_local_signed_attributions_and_reconciles_probability(tmp_path, monkeypatch):
    rng = np.random.RandomState(17)
    x = rng.normal(size=(120, 2))
    y = ((x[:, 0] * 1.4 + x[:, 1] * 0.3) > 0.15).astype(int)
    model = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("classifier", RandomForestClassifier(
            n_estimators=30,
            min_samples_leaf=2,
            random_state=17,
        )),
    ])
    model.fit(x, y)

    artifact = {
        "model": model,
        "model_version": "test-tree-shap-v2",
        "hazard_type": "flood",
        "feature_names": ["rainfall_mm", "humidity_pct"],
        "positive_class": 1,
        "classes": [0, 1],
        "positive_class_meaning": "labelled positive flood outcome",
        "shap_background": x[:30].tolist(),
        "metrics": {"roc_auc": 0.9},
    }
    artifact_dir = tmp_path / "models"
    artifact_dir.mkdir()
    joblib.dump(artifact, artifact_dir / "flood_model.joblib")

    monkeypatch.setattr(
        "app.integrations.ai.ml_registry.get_settings",
        lambda: SimpleNamespace(MODEL_ENABLED=True, MODEL_ARTIFACT_DIR=str(artifact_dir)),
    )

    registry = ArtifactGatedMLRegistry()
    assert registry.is_ready(HazardType.FLOOD)

    result = registry.predict(
        HazardType.FLOOD,
        {"rainfall_mm": 1.1, "humidity_pct": 0.4},
    )

    assert result["explanation_method"].startswith("TreeSHAP")
    assert len(result["contributing_factors"]) == 2
    assert all("shap_value" in factor for factor in result["contributing_factors"])
    assert all(factor["impact"] in {"increasing", "decreasing", "neutral"} for factor in result["contributing_factors"])
    assert abs(
        result["shap_base_value"]
        + sum(factor["shap_value"] for factor in result["contributing_factors"]) * 100
        - result["risk_score"]
    ) < 1.0
    assert result["explanation_details"]["positive_class_meaning"] == "labelled positive flood outcome"
