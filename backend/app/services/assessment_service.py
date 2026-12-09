from __future__ import annotations

from datetime import timedelta
from typing import Any, Dict, List, Optional, Tuple

from pymongo.database import Database

from app.integrations.ai.ml_registry import ArtifactGatedMLRegistry
from app.models.enums import AlertStatus, AssessmentMethod, HazardType, RiskLevel
from app.repositories.domain_repos import AlertRepository, AssessmentRepository, ObservationRepository
from app.schemas.assessment import RunAssessmentRequest
from app.services.audit_service import AuditService
from app.services.observation_service import ObservationService
from app.services.recommendation_service import RULE_RECOMMENDATIONS
from app.utils.time_utils import ensure_utc, utc_now


def _score_to_level(score: Optional[float]) -> RiskLevel:
    if score is None:
        return RiskLevel.UNKNOWN
    if score >= 75:
        return RiskLevel.CRITICAL
    if score >= 55:
        return RiskLevel.HIGH
    if score >= 30:
        return RiskLevel.MODERATE
    return RiskLevel.LOW


class AssessmentService:
    """
    Executes multi-disaster assessments grounded strictly in persisted MongoDB
    observations. Never invents observations or trained ML predictions.
    """

    def __init__(self, db: Database) -> None:
        self.db = db
        self.obs_repo = ObservationRepository(db)
        self.repo = AssessmentRepository(db)
        self.alert_repo = AlertRepository(db)
        self.audit = AuditService(db)
        self.ml_registry = ArtifactGatedMLRegistry()

    def _find_recent_observation(
        self,
        region: str,
        lookback_hours: int,
    ) -> Optional[Dict[str, Any]]:
        items, _ = self.obs_repo.list_observations(region=region, limit=10, offset=0)
        cutoff = utc_now() - timedelta(hours=lookback_hours)
        for item in items:
            obs_time = ensure_utc(item.get("observed_at"))
            if obs_time and obs_time >= cutoff:
                return item
        return None

    def _evaluate_rule_baseline(
        self,
        hazard: HazardType,
        obs: Optional[Dict[str, Any]],
    ) -> Dict[str, Any]:
        # Earthquake strictly requires post-event seismic feed / trained impact artifact.
        if hazard == HazardType.EARTHQUAKE:
            return {
                "risk_score": None,
                "risk_level": RiskLevel.UNKNOWN.value,
                "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                "model_version": "artifact-gated-untrained",
                "model_status": "untrained",
                "evidence_coverage_pct": 0.0,
                "contributing_factors": [
                    {
                        "feature": "usgs_recent_events",
                        "label": "Post-Event Seismic Feed",
                        "observed_value": None,
                        "threshold_reference": "Post-event shaking estimation only",
                        "contribution_weight": 0.0,
                        "impact": "missing",
                        "explanation": "No post-event USGS seismic ingestion or trained shaking impact artifact is configured.",
                    }
                ],
                "available_features": [],
                "missing_features": ["usgs_event_feed", "trained_seismic_impact_artifact", "site_vs30_soil_class"],
                "limitations": [
                    "No trained earthquake impact artifact is available.",
                    "System strictly evaluates post-event impact when data is supplied; it never predicts future earthquakes.",
                ],
                "summary_explanation": "Returned Unknown: no post-event seismic observation or trained ML artifact exists.",
            }

        if obs is None:
            return {
                "risk_score": None,
                "risk_level": RiskLevel.UNKNOWN.value,
                "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                "model_version": "rule-baseline-v1.0",
                "model_status": "insufficient_evidence",
                "evidence_coverage_pct": 0.0,
                "contributing_factors": [],
                "available_features": [],
                "missing_features": ["recent_environmental_observation"],
                "limitations": [
                    "No stored environmental observation exists within the requested lookback window for this location.",
                    "Submit a manual observation or collect weather data before running an assessment.",
                ],
                "summary_explanation": "Insufficient stored observations in the lookback window; risk remains Unknown.",
            }

        temp = obs.get("temperature_c")
        hum = obs.get("humidity_pct")
        rain = obs.get("rainfall_mm")
        wind = obs.get("wind_speed_kmh")
        pressure = obs.get("pressure_hpa")

        available: List[str] = []
        missing: List[str] = []
        factors: List[Dict[str, Any]] = []
        score = 0.0

        for key, val in [
            ("temperature_c", temp),
            ("humidity_pct", hum),
            ("rainfall_mm", rain),
            ("wind_speed_kmh", wind),
            ("pressure_hpa", pressure),
        ]:
            if val is not None:
                available.append(key)

        if hazard == HazardType.FLOOD:
            if rain is not None:
                rain_w = min(65.0, float(rain) * 1.4)
                score += rain_w
                factors.append(
                    {
                        "feature": "rainfall_mm",
                        "label": "Recorded Precipitation",
                        "observed_value": rain,
                        "unit": "mm",
                        "threshold_reference": "> 30 mm elevated runoff",
                        "contribution_weight": round(rain_w, 1),
                        "impact": "elevating" if float(rain) >= 15 else "stabilizing",
                        "explanation": "Higher precipitation increases surface runoff and urban drainage load.",
                    }
                )
            else:
                missing.append("rainfall_mm")

            if hum is not None:
                hum_w = 18.0 if float(hum) >= 80 else 6.0
                score += hum_w
                factors.append(
                    {
                        "feature": "humidity_pct",
                        "label": "Relative Humidity",
                        "observed_value": hum,
                        "unit": "%",
                        "threshold_reference": ">= 80% slow drying",
                        "contribution_weight": hum_w,
                        "impact": "elevating" if float(hum) >= 80 else "stabilizing",
                        "explanation": "High humidity slows surface evaporation.",
                    }
                )
            else:
                missing.append("humidity_pct")
            missing.extend(["river_water_level_m", "stormwater_gauge_telemetry"])

        elif hazard == HazardType.LANDSLIDE:
            if rain is not None:
                rain_w = min(62.0, float(rain) * 1.35)
                score += rain_w
                factors.append(
                    {
                        "feature": "rainfall_mm",
                        "label": "Precipitation Intensity",
                        "observed_value": rain,
                        "unit": "mm",
                        "threshold_reference": "> 35 mm slope saturation",
                        "contribution_weight": round(rain_w, 1),
                        "impact": "elevating" if float(rain) >= 20 else "stabilizing",
                        "explanation": "Rainfall increases regolith pore-water pressure on slopes.",
                    }
                )
            else:
                missing.append("rainfall_mm")

            if hum is not None:
                hum_w = 22.0 if float(hum) >= 85 else 8.0
                score += hum_w
                factors.append(
                    {
                        "feature": "humidity_pct",
                        "label": "Atmospheric Saturation",
                        "observed_value": hum,
                        "unit": "%",
                        "threshold_reference": ">= 85%",
                        "contribution_weight": hum_w,
                        "impact": "elevating" if float(hum) >= 85 else "stabilizing",
                        "explanation": "Prolonged atmospheric moisture slows slope drainage.",
                    }
                )
            else:
                missing.append("humidity_pct")
            missing.extend(["dem_slope_gradient_deg", "soil_moisture_sensor"])

        elif hazard == HazardType.CYCLONE:
            if wind is not None:
                wind_w = min(58.0, float(wind) * 0.85)
                score += wind_w
                factors.append(
                    {
                        "feature": "wind_speed_kmh",
                        "label": "Surface Wind Speed",
                        "observed_value": wind,
                        "unit": "km/h",
                        "threshold_reference": "> 50 km/h gale onset",
                        "contribution_weight": round(wind_w, 1),
                        "impact": "elevating" if float(wind) >= 40 else "stabilizing",
                        "explanation": "Elevated surface winds reflect intensifying cyclonic circulation.",
                    }
                )
            else:
                missing.append("wind_speed_kmh")

            if pressure is not None:
                p_drop = max(0.0, 1013.0 - float(pressure))
                p_w = min(38.0, p_drop * 2.1)
                score += p_w
                factors.append(
                    {
                        "feature": "pressure_hpa",
                        "label": "Surface Pressure",
                        "observed_value": pressure,
                        "unit": "hPa",
                        "threshold_reference": "< 1000 hPa low core",
                        "contribution_weight": round(p_w, 1),
                        "impact": "elevating" if float(pressure) < 1004 else "stabilizing",
                        "explanation": "Falling sea-level pressure corresponds to organized convective systems.",
                    }
                )
            else:
                missing.append("pressure_hpa")
            missing.extend(["official_cyclone_best_track", "storm_surge_gauge"])

        elif hazard == HazardType.WILDFIRE:
            if temp is not None:
                t_w = max(4.0, min(48.0, (float(temp) - 18.0) * 2.0))
                score += t_w
                factors.append(
                    {
                        "feature": "temperature_c",
                        "label": "Ambient Temperature",
                        "observed_value": temp,
                        "unit": "°C",
                        "threshold_reference": "> 35 °C fire weather",
                        "contribution_weight": round(t_w, 1),
                        "impact": "elevating" if float(temp) >= 34 else "stabilizing",
                        "explanation": "High heat accelerates fine-fuel desiccation.",
                    }
                )
            else:
                missing.append("temperature_c")

            if hum is not None:
                dry_w = max(4.0, min(42.0, (100.0 - float(hum)) * 0.55))
                score += dry_w
                factors.append(
                    {
                        "feature": "humidity_pct",
                        "label": "Humidity Deficit",
                        "observed_value": hum,
                        "unit": "%",
                        "threshold_reference": "< 35% dry air",
                        "contribution_weight": round(dry_w, 1),
                        "impact": "elevating" if float(hum) <= 40 else "stabilizing",
                        "explanation": "Dry air increases vegetation flammability.",
                    }
                )
            else:
                missing.append("humidity_pct")
            missing.extend(["nasa_firms_hotspots", "fuel_moisture_index"])

        elif hazard == HazardType.DROUGHT:
            if rain is not None:
                def_w = 40.0 if float(rain) < 2 else (20.0 if float(rain) < 10 else 5.0)
                score += def_w
                factors.append(
                    {
                        "feature": "rainfall_mm",
                        "label": "Short-Window Rainfall Deficit",
                        "observed_value": rain,
                        "unit": "mm",
                        "threshold_reference": "< 2 mm dry spell",
                        "contribution_weight": def_w,
                        "impact": "elevating" if float(rain) < 5 else "stabilizing",
                        "explanation": "Low rainfall sustains surface moisture deficit.",
                    }
                )
            else:
                missing.append("rainfall_mm")

            if temp is not None:
                heat_w = max(5.0, min(42.0, (float(temp) - 22.0) * 2.0))
                score += heat_w
                factors.append(
                    {
                        "feature": "temperature_c",
                        "label": "Evapotranspiration Thermal Load",
                        "observed_value": temp,
                        "unit": "°C",
                        "threshold_reference": "> 34 °C",
                        "contribution_weight": round(heat_w, 1),
                        "impact": "elevating" if float(temp) >= 33 else "stabilizing",
                        "explanation": "Higher ambient heat accelerates surface water loss.",
                    }
                )
            else:
                missing.append("temperature_c")
            missing.extend(["30d_precipitation_anomaly", "ndvi_vegetation_index"])

        if not factors:
            return {
                "risk_score": None,
                "risk_level": RiskLevel.UNKNOWN.value,
                "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                "model_version": "rule-baseline-v1.0",
                "model_status": "insufficient_evidence",
                "evidence_coverage_pct": 0.0,
                "contributing_factors": [],
                "available_features": available,
                "missing_features": missing,
                "limitations": ["Stored observation lacks the required fields for this hazard baseline."],
                "summary_explanation": "Observation found, but required hazard parameters are missing.",
            }

        final_score = round(min(100.0, max(0.0, score)), 1)
        level = _score_to_level(final_score)
        total_expected = len(available) + len(missing)
        coverage = round((len(available) / total_expected) * 100.0, 1) if total_expected > 0 else 0.0

        return {
            "risk_score": final_score,
            "risk_level": level.value,
            "assessment_method": AssessmentMethod.RULE_BASED_BASELINE.value,
            "model_version": "rule-baseline-v1.0",
            "model_status": "baseline_only",
            "evidence_coverage_pct": coverage,
            "contributing_factors": factors,
            "available_features": available,
            "missing_features": missing,
            "limitations": [
                "Computed using documented rule-based baseline thresholds, NOT a trained ML prediction model.",
                f"Evidence coverage ({coverage}%) measures feature availability, NOT disaster probability.",
            ],
            "summary_explanation": (
                f"{level.value.upper()} rule-based baseline ({final_score}/100) for {hazard.value} "
                f"derived from persisted observation ({obs.get('source', 'stored record')})."
            ),
        }

    def _evaluate_trained_model(
        self,
        hazard: HazardType,
        obs: Optional[Dict[str, Any]],
    ) -> Dict[str, Any]:
        if obs is None:
            return {
                "risk_score": None,
                "risk_level": RiskLevel.UNKNOWN.value,
                "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                "model_version": "trained-model-insufficient-data",
                "model_status": "insufficient_evidence",
                "evidence_coverage_pct": 0.0,
                "contributing_factors": [],
                "available_features": [],
                "missing_features": ["recent_environmental_observation"],
                "limitations": ["A trained artifact exists, but no recent observation is available."],
                "summary_explanation": "Trained model was not run because recent input observations are missing.",
            }

        features = {
            key: obs.get(key)
            for key in ("temperature_c", "humidity_pct", "rainfall_mm", "wind_speed_kmh", "pressure_hpa")
        }
        try:
            prediction = self.ml_registry.predict(hazard, features)
        except (ValueError, TypeError) as exc:
            return {
                "risk_score": None,
                "risk_level": RiskLevel.UNKNOWN.value,
                "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                "model_version": "trained-model-input-mismatch",
                "model_status": "insufficient_evidence",
                "evidence_coverage_pct": 0.0,
                "contributing_factors": [],
                "available_features": [key for key, value in features.items() if value is not None],
                "missing_features": [str(exc)],
                "limitations": ["The trained artifact could not be evaluated with the current observation schema."],
                "summary_explanation": f"Trained model skipped: {exc}",
            }

        prediction["assessment_method"] = AssessmentMethod.ARTIFACT_GATED_ML.value
        return prediction

    def run_assessment(
        self,
        payload: RunAssessmentRequest,
        actor: Dict[str, Any],
    ) -> List[Dict[str, Any]]:
        # Refresh weather from the live provider before evaluating. If the provider is
        # unavailable, retain the persisted-observation fallback and disclose the gap.
        live_weather_error: Optional[str] = None
        if any(hazard != HazardType.EARTHQUAKE for hazard in payload.hazard_types):
            try:
                ObservationService(self.db).collect_open_meteo_weather(
                    payload.region,
                    payload.latitude,
                    payload.longitude,
                    actor,
                )
            except Exception:
                live_weather_error = "Live Open-Meteo collection failed; assessment used the most recent stored observation, if available."

        obs = self._find_recent_observation(payload.region, payload.lookback_hours)
        now = utc_now()
        results: List[Dict[str, Any]] = []

        for hazard in payload.hazard_types:
            if self.ml_registry.is_ready(hazard):
                eval_data = self._evaluate_trained_model(hazard, obs)
            elif not payload.use_rule_baseline:
                    eval_data = {
                        "risk_score": None,
                        "risk_level": RiskLevel.UNKNOWN.value,
                        "assessment_method": AssessmentMethod.UNAVAILABLE.value,
                        "model_version": "artifact-gated-untrained",
                        "model_status": "untrained",
                        "evidence_coverage_pct": 0.0,
                        "contributing_factors": [],
                        "available_features": [],
                        "missing_features": ["validated_ml_artifact"],
                        "limitations": [
                            f"No validated ML artifact exists for {hazard.value} and rule baseline was disabled."
                        ],
                        "summary_explanation": f"ML artifact unavailable for {hazard.value}; returned Unknown.",
                    }
            else:
                eval_data = self._evaluate_rule_baseline(hazard, obs)

            if live_weather_error:
                eval_data["limitations"] = [
                    *eval_data.get("limitations", []),
                    live_weather_error,
                ]

            recs = list(RULE_RECOMMENDATIONS.get(hazard, []))
            doc = self.repo.insert_one(
                {
                    "region": payload.region.strip(),
                    "latitude": payload.latitude,
                    "longitude": payload.longitude,
                    "hazard_type": hazard.value,
                    "risk_level": eval_data["risk_level"],
                    "risk_score": eval_data["risk_score"],
                    "assessment_method": eval_data["assessment_method"],
                    "model_version": eval_data["model_version"],
                    "model_status": eval_data["model_status"],
                    "evidence_coverage_pct": eval_data["evidence_coverage_pct"],
                    "assessed_at": now,
                    "lookback_hours": payload.lookback_hours,
                    "contributing_factors": eval_data["contributing_factors"],
                    "available_features": eval_data["available_features"],
                    "missing_features": eval_data["missing_features"],
                    "evidence_references": [f"observation:{obs['id']}"] if obs else [],
                    "limitations": eval_data["limitations"],
                    "recommendations": recs,
                    "summary_explanation": eval_data["summary_explanation"],
                    "status": "completed",
                    "requested_by": actor["id"],
                    "created_at": now,
                }
            )
            results.append(doc)

            # Create real persisted alert ONLY when assessment yields HIGH or CRITICAL
            if doc["risk_level"] in {RiskLevel.HIGH.value, RiskLevel.CRITICAL.value}:
                self.alert_repo.insert_one(
                    {
                        "hazard_type": hazard.value,
                        "risk_level": doc["risk_level"],
                        "region": doc["region"],
                        "latitude": doc["latitude"],
                        "longitude": doc["longitude"],
                        "title": f"{doc['risk_level'].upper()} {hazard.value.title()} Baseline Threshold Alert",
                        "explanation": doc["summary_explanation"],
                        "recommended_actions": recs,
                        "related_assessment_id": doc["id"],
                        "related_incident_id": None,
                        "status": AlertStatus.ACTIVE.value,
                        "acknowledged": False,
                        "acknowledged_by": None,
                        "acknowledged_at": None,
                        "resolved_by": None,
                        "resolved_at": None,
                        "delivery_mode": "in_app_only",
                        "created_at": now,
                        "updated_at": now,
                    }
                )

        self.audit.record(
            action="assessment.run",
            resource_type="assessment",
            resource_id=results[0]["id"] if results else None,
            actor=actor,
            details={"region": payload.region, "hazards": [h.value for h in payload.hazard_types]},
        )
        return results

    def list_assessments(
        self,
        region: Optional[str] = None,
        hazard_type: Optional[str] = None,
        risk_level: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        return self.repo.list_assessments(
            region=region,
            hazard_type=hazard_type,
            risk_level=risk_level,
            limit=limit,
            offset=offset,
        )

    def get_models_status(self) -> List[Dict[str, Any]]:
        return self.ml_registry.list_statuses()
