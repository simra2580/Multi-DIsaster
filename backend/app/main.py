from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import (
    administration,
    alerts,
    analytics,
    assessments,
    auth,
    health,
    hospitals,
    incidents,
    observations,
    recommendations,
    routes,
    seismic,
    users,
)
from app.core.config import get_settings
from app.core.database import close_mongo_client, ensure_indexes, get_database_or_none, ping_database

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("aegisgrid")


@asynccontextmanager
async def lifespan(_: FastAPI):
    ok, err = ping_database()
    if ok:
        db = get_database_or_none()
        if db is not None:
            ensure_indexes(db)
            logger.info("MongoDB connected and indexes ensured.")
    else:
        logger.warning("MongoDB unavailable at startup: %s", err)
    yield
    close_mongo_client()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version="2.0.0",
        docs_url="/docs",
        openapi_url="/api/v1/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError):
        errors = jsonable_encoder(exc.errors())
        first_msg = errors[0].get("msg", "Request validation failed.") if errors else "Request validation failed."
        return JSONResponse(
            status_code=422,
            content={
                "detail": first_msg,
                "errors": errors,
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception):
        logger.exception("Unhandled backend exception: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error. Check server logs."},
        )

    # Root & versioned health
    app.include_router(health.router)

    # API v1 routes
    prefix = settings.API_V1_PREFIX
    app.include_router(auth.router, prefix=prefix)
    app.include_router(users.router, prefix=prefix)
    app.include_router(observations.router, prefix=prefix)
    app.include_router(assessments.router, prefix=prefix)
    app.include_router(incidents.router, prefix=prefix)
    app.include_router(alerts.router, prefix=prefix)
    app.include_router(recommendations.router, prefix=prefix)
    app.include_router(hospitals.router, prefix=prefix)
    app.include_router(routes.router, prefix=prefix)
    app.include_router(seismic.router, prefix=prefix)
    app.include_router(analytics.router, prefix=prefix)
    app.include_router(administration.router, prefix=prefix)

    @app.get("/", tags=["Root"])
    def root():
        return {
            "service": settings.APP_NAME,
            "version": "2.0.0",
            "docs": "/docs",
            "health": "/api/v1/health",
        }

    return app


app = create_app()
