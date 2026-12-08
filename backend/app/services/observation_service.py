from __future__ import annotations

from typing import Any, Dict, Optional, Tuple

from fastapi import HTTPException, status
from pymongo.database import Database

from app.integrations.weather.open_meteo import OpenMeteoAdapter
from app.models.enums import ObservationQualityStatus, ObservationSourceType
from app.repositories.domain_repos import ObservationRepository
from app.schemas.observation import ObservationCreate
from app.services.audit_service import AuditService
from app.utils.time_utils import utc_now


class ObservationService:
    def __init__(self, db: Database) -> None:
        self.repo = ObservationRepository(db)
        self.audit = AuditService(db)
        self.weather_adapter = OpenMeteoAdapter()

    def create_observation(
        self,
        payload: ObservationCreate,
        actor: Dict[str, Any],
    ) -> Dict[str, Any]:
        # Enforce integrity: manual entry cannot masquerade as physical IoT sensor
        source_type = payload.source_type
        quality = (
            ObservationQualityStatus.UNVERIFIED_MANUAL.value
            if source_type == ObservationSourceType.MANUAL_ENTRY
            else ObservationQualityStatus.ESTIMATED_MODEL.value
            if source_type in {ObservationSourceType.WEATHER_MODEL, ObservationSourceType.AIR_QUALITY_MODEL}
            else ObservationQualityStatus.VALIDATED.value
        )

        doc = {
            "region": payload.region.strip(),
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "observation_type": payload.observation_type,
            "measurement_value": payload.measurement_value,
            "measurement_unit": payload.measurement_unit,
            "observed_at": payload.observed_at or utc_now(),
            "source": payload.source.strip(),
            "source_type": source_type.value,
            "source_reference": payload.source_reference,
            "quality_status": quality,
            "recorded_by": actor["id"],
            "recorded_by_email": actor["email"],
            "temperature_c": payload.temperature_c,
            "humidity_pct": payload.humidity_pct,
            "rainfall_mm": payload.rainfall_mm,
            "wind_speed_kmh": payload.wind_speed_kmh,
            "pressure_hpa": payload.pressure_hpa,
            "aqi": payload.aqi,
            "pm25": payload.pm25,
            "pm10": payload.pm10,
            "notes": payload.notes,
            "metadata": payload.metadata,
            "created_at": utc_now(),
        }
        created = self.repo.insert_one(doc)
        self.audit.record(
            action="observation.create",
            resource_type="observation",
            resource_id=created["id"],
            actor=actor,
            details={"region": created["region"], "source_type": created["source_type"]},
        )
        return created

    def list_observations(
        self,
        region: Optional[str] = None,
        source_type: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[list[Dict[str, Any]], int]:
        return self.repo.list_observations(
            region=region,
            source_type=source_type,
            limit=limit,
            offset=offset,
        )

    def collect_open_meteo_weather(
        self,
        region: str,
        latitude: float,
        longitude: float,
        actor: Dict[str, Any],
    ) -> Dict[str, Any]:
        try:
            data = self.weather_adapter.collect_current_weather(region, latitude, longitude)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Open-Meteo weather provider unavailable: {exc}",
            ) from exc

        data["recorded_by"] = actor["id"]
        data["recorded_by_email"] = actor["email"]
        data["created_at"] = utc_now()
        created = self.repo.insert_one(data)
        self.audit.record(
            action="observation.collect_open_meteo_weather",
            resource_type="observation",
            resource_id=created["id"],
            actor=actor,
            details={"region": region},
        )
        return created

    def collect_open_meteo_air_quality(
        self,
        region: str,
        latitude: float,
        longitude: float,
        actor: Dict[str, Any],
    ) -> Dict[str, Any]:
        try:
            data = self.weather_adapter.collect_air_quality(region, latitude, longitude)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Open-Meteo air quality provider unavailable: {exc}",
            ) from exc

        data["recorded_by"] = actor["id"]
        data["recorded_by_email"] = actor["email"]
        data["created_at"] = utc_now()
        created = self.repo.insert_one(data)
        self.audit.record(
            action="observation.collect_open_meteo_air_quality",
            resource_type="observation",
            resource_id=created["id"],
            actor=actor,
            details={"region": region},
        )
        return created
