from __future__ import annotations

import secrets
from functools import lru_cache
from typing import List

from pydantic import PrivateAttr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AegisGrid AI — Multi-Disaster Risk Assessment & Decision Support API"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Database
    MONGODB_URL: str = ""
    DATABASE_NAME: str = "disaster_intelligence"
    MONGO_TIMEOUT_MS: int = 4000

    # Frontend & CORS
    FRONTEND_BASE_URL: str = "http://localhost:5173"
    CORS_ORIGINS_RAW: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Auth & Tokens
    AUTH_SECRET_KEY: str = ""
    AUTH_ALGORITHM: str = "HS256"
    AUTH_ACCESS_TOKEN_MINUTES: int = 30
    AUTH_REFRESH_TOKEN_DAYS: int = 7
    EMAIL_VERIFICATION_TOKEN_MINUTES: int = 60
    PASSWORD_RESET_TOKEN_MINUTES: int = 30
    REQUIRE_EMAIL_VERIFICATION: bool = True
    AUTH_RATE_LIMIT_PER_MINUTE: int = 30

    # SMTP
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@aegisgrid.local"
    SMTP_FROM_NAME: str = "AegisGrid AI Platform"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False

    # External Data Integrations
    OPEN_METEO_ENABLED: bool = True
    USGS_FEED_ENABLED: bool = True
    NASA_FIRMS_MAP_KEY: str = ""
    OVERPASS_URL: str = "https://overpass-api.de/api/interpreter"
    OVERPASS_FALLBACK_URLS_RAW: str = "https://overpass.private.coffee/api/interpreter"
    OSRM_BASE_URL: str = "https://router.project-osrm.org"
    DEFAULT_SEARCH_RADIUS_M: int = 10000
    MAX_SEARCH_RADIUS_M: int = 50000

    # AI / ML Contracts
    MODEL_ENABLED: bool = True
    MODEL_ARTIFACT_PATH: str = "artifacts/model.joblib"
    MODEL_ARTIFACT_DIR: str = "artifacts/models"
    MODEL_MAX_DATA_AGE_MINUTES: int = 180

    # Scheduler
    ENABLE_SCHEDULER: bool = False
    COLLECTOR_INTERVAL_SECONDS: int = 600
    COLLECTOR_LOCATIONS_RAW: str = "Bengaluru,12.9716,77.5946"

    _ephemeral_dev_key: str = PrivateAttr(default_factory=lambda: secrets.token_urlsafe(48))

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS_RAW.split(",") if o.strip()]

    @property
    def jwt_signing_key(self) -> str:
        key = (self.AUTH_SECRET_KEY or "").strip()
        if self.ENVIRONMENT.lower() == "production" and len(key) < 32:
            raise RuntimeError(
                "AUTH_SECRET_KEY must be set to at least 32 characters in production."
            )
        if len(key) >= 16:
            return key
        return self._ephemeral_dev_key

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST.strip() and self.SMTP_FROM_EMAIL.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
