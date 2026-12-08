# Multi-Disaster Intelligence & Decision Support — Backend

FastAPI backend research prototype. It provides:
- Environmental observation ingestion and canonical reading normalization.
- On-demand Open-Meteo weather-model estimates, USGS recent earthquake events, and optional NASA FIRMS detections.
- MongoDB persistence for observations, assessments, incidents and alerts.
- Artifact-gated supervised-ML inference contracts for all six hazard categories.
- Chronological training, validation and held-out testing with event/spatial group separation and persisted metrics.
- Explicit model-unavailable, missing-feature and stale-data responses; no rule-based fallback masquerades as ML.
- Research-only feature ablations, dataset provenance and model evaluation metadata.
- Hazard-specific preparedness recommendations.
- Civilian/operator/admin authentication and role-protected operations.
- Historical analytics.
- Nearby hospital/clinic discovery using OpenStreetMap Overpass.
- Route estimates using the public OSRM demo service.
- Optional periodic data collection scheduler.

## Important research and safety limitations

This is a research prototype, not a certified disaster warning or emergency dispatch service. No project-owned
historical training tables or validated model artifacts are bundled, so model status remains untrained/unavailable
until properly sourced and prepared datasets pass the documented validation gates. Do not report accuracy or
prediction results until genuine training and held-out testing have completed.

All model outputs are marked research-only. The displayed probability is calibrated on a validation split, but the
decision threshold is selected for validation F1 and is not an evacuation threshold. Feature ablations are
non-additive associations, not causal explanations. Earthquake support is strictly a post-event shaking/impact
estimate; this system does not predict future earthquakes.

Open-Meteo values are model-derived weather estimates/reanalysis, not physical sensor readings. A live API
connection does not imply a trained model. Flood water-level, landslide terrain, cyclone track, and vegetation
features currently have no configured live source. NASA FIRMS collection requires a user-provided API key.
Notification dispatch is simulated only; no external provider is configured.

The public OSRM demo route does not account for live road closures or disaster damage. The route endpoint explicitly warns about this. The `avoid_points` input is not yet enforced by the demo adapter. Hospital listings do not indicate available beds, emergency capacity, operating status or medical suitability. Verify facilities by phone/official sources. Recommendations are general guidance and never override local authorities.

## Requirements

- Python 3.12
- MongoDB Atlas or local MongoDB
- Internet connection for external Open-Meteo, Overpass and OSRM endpoints

## Windows setup

Open the `backend` directory in VS Code.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

If PowerShell blocks activation, use:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.venv\Scripts\Activate.ps1
```

## macOS/Linux setup

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
```

## Authentication configuration

Set `AUTH_SECRET_KEY` to a cryptographically random value of at least 32 characters before production deployment.
The development server generates an in-memory signing key when unset; development tokens stop working after a
restart. Never commit the key. Access tokens expire after 30 minutes by default.

Civilian accounts may self-register. Operator registration stays pending until an administrator approves it.
Bootstrap the first administrator interactively from the backend directory with:

```powershell
py -3.12 -m scripts.create_admin
```

The command prompts for the password without echoing it and stores only an Argon2id password hash. Database
connectivity is required. Login and registration requests are rate-limited. Use HTTPS in deployment; do not expose
the development server directly to the public internet.

## MongoDB configuration

In `.env`, set `MONGODB_URL` and `DATABASE_NAME`.

For MongoDB Atlas:
1. Create a database user.
2. Add your current IP address under Network Access.
3. Copy the Python driver connection string.
4. Replace username/password/cluster placeholders.
5. URL-encode special characters in the password.
6. Never commit `.env` or share its contents.

The API starts even if MongoDB is unavailable, but database-backed endpoints return HTTP 503 until it connects. Check `/health`.

## Run

From the `backend` directory:

```bash
uvicorn app.main:app --reload
```

Open:
- Swagger docs: http://127.0.0.1:8000/docs
- Root: http://127.0.0.1:8000/
- Health: http://127.0.0.1:8000/health

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/health` | API and database status |
| POST | `/api/v1/auth/register` | Civilian registration or pending operator request |
| POST | `/api/v1/auth/login` | Issue short-lived bearer token |
| GET | `/api/v1/auth/me` | Current authenticated account |
| GET/PATCH | `/api/v1/auth/admin/operators/*` | Admin-only operator approval |
| POST | `/api/v1/observations` | Store normalized sensor/environment observation |
| GET | `/api/v1/observations` | List observations |
| POST | `/api/v1/data-sources/open-meteo/collect` | Fetch and store current weather |
| POST | `/api/v1/data-sources/open-meteo/air-quality/collect` | Fetch and store current air quality |
| POST | `/api/v1/data-sources/usgs/earthquakes/nearby` | Query nearby post-event earthquake events from USGS ComCat |
| POST | `/api/v1/assessments/run` | Collect current weather, run available hazard models and persist results |
| GET | `/api/v1/assessments` | Assessment history |
| GET | `/api/v1/models/status` | Artifact, evaluation, source and feature readiness for all six hazards |
| GET | `/api/v1/analytics/summary` | Historical counts and risk distribution |
| POST | `/api/v1/incidents` | Submit community incident report |
| GET | `/api/v1/incidents` | List incident reports |
| GET | `/api/v1/alerts` | List generated alerts |
| PATCH | `/api/v1/alerts/{id}/acknowledge` | Acknowledge an alert |
| POST | `/api/v1/recommendations` | Return hazard/risk guidance |
| POST | `/api/v1/hospitals/nearby` | Find nearby OSM medical facilities |
| POST | `/api/v1/routes/estimate` | Estimate route via OSRM |

Domain data routes require a bearer token. Public health and model-status endpoints do not expose user data.
Operators/admins may ingest observations, manually collect provider data and acknowledge alerts. Civilians can
read the dashboard and submit community incident reports; community reports are always stored as unverified.

## Model data and training

Historical datasets and trained model artifacts are not included. Review [data/README.md](data/README.md) for
credible source choices, terms, target definitions and the required canonical table/manifest contract. Never
fabricate event labels, negatives, evaluation metrics or sensor readings. Train only after source licenses,
coverage, labels, feature timing and group-disjoint splits have been verified:

```powershell
py -3.12 -m scripts.train_models
py -3.12 -m pytest tests
```

The training command reports missing/rejected data and exits unsuccessfully rather than creating placeholder
models. It writes accepted artifacts under ignored `artifacts/models/`. A trained artifact is research-only and
must be independently reviewed before any operational use. The current model registry should report six
untrained artifacts until genuine data are prepared and a successful training run is performed.

## Assessment workflow

1. Sign in with an approved account or create a civilian account in the Streamlit frontend.
2. Call `POST /api/v1/assessments/run` with the selected location:

```json
{
  "latitude": 12.9716,
  "longitude": 77.5946,
  "region": "Bengaluru",
  "hazard_types": ["flood", "landslide", "cyclone", "earthquake", "wildfire", "drought"],
  "lookback_hours": 24
}
```

The endpoint fetches current Open-Meteo conditions and, where requested, USGS recent events and optional NASA
FIRMS detections. It stores unknown/unavailable results if no validated artifact or required fresh feature exists.
Exact-coordinate observation matching is still a prototype limitation.

3. Inspect source/model statuses through `GET /api/v1/models/status`.
4. Inspect persisted alerts using `GET /api/v1/alerts`; delivery remains simulated.
5. Hospital and route endpoints require authentication and use public OSM/OSRM demo services.

## Optional scheduled collection

Set in `.env`:
```
ENABLE_SCHEDULER=true
COLLECTOR_INTERVAL_SECONDS=600
COLLECTOR_LOCATIONS_RAW=Bengaluru,12.9716,77.5946;Mysuru,12.2958,76.6394
```
Restart the server. This collects Open-Meteo current weather at the configured interval. Do not run multiple app workers with this in-process scheduler; use a dedicated worker/queue for deployment.

## Data sources and attribution

- Open-Meteo weather API and archived forecasts: https://open-meteo.com/en/docs
- Open-Meteo air quality API: https://open-meteo.com/en/docs/air-quality-api
- USGS ComCat real-time GeoJSON: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php
- NASA FIRMS active-fire API: https://firms.modaps.eosdis.nasa.gov/ (requires an API key)
- OpenStreetMap data / Overpass API: https://www.openstreetmap.org/ and https://overpass-api.de/
- OSRM routing: https://project-osrm.org/

Follow each provider's terms, attribution requirements, rate limits and availability conditions. Public demo endpoints are not guaranteed production services.

## Research extension points

- `app/ml/contracts.py`: maintain explicit hazard targets and feature requirements.
- `app/ml/training.py`: validate source-attributed historical tables and evaluate models.
- `app/ml/sources.py`: identify missing live features and configured providers.
- `app/services/risk_engine.py`: retained only as an illustrative legacy baseline; it is not called by the assessment route.
- `app/services/normalization.py`: add source-specific schemas, unit conversion and provenance.
- `app/services/geo_services.py`: add road closure overlays, route alternatives and hazard-aware edge costs.
- `app/services/explainability.py`: integrate validated SHAP or model-specific explanations.
- `app/services/collectors.py`: add approved satellite, sensor and other provider adapters.
- `app/services/scheduler.py`: move production collection to a durable job queue.

Do not claim novelty based on this starter implementation. Novelty must be established through a verified literature review and experiments against appropriate baselines.
