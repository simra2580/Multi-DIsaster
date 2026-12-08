# AegisGrid AI — Multi-Disaster Risk Assessment & Decision Support System (Frontend)

A production-quality, IEEE-ready React + TypeScript + Vite frontend for an **AI-Driven Real-Time Disaster Risk Assessment and Decision Support System**.

Designed with two cohesive visual themes—a **Dark Emergency Command-Centre** theme and a **Clean Light Government Intelligence Portal** theme—while enforcing strict epistemic transparency between live backend telemetry, stored application records, rule-based baselines, untrained ML artifact gates, and explicitly unavailable integrations.

---

## 1. Tech Stack

- **Core**: React 18, TypeScript 5.6, Vite 5.4
- **Styling & Design System**: Tailwind CSS 3.4, CSS custom property design tokens, Inter + Plus Jakarta Sans + JetBrains Mono
- **Motion & Icons**: Framer Motion, Lucide React
- **Geospatial Cartography**: React Leaflet + Leaflet + OpenStreetMap tiles
- **Visual Analytics**: Recharts (Pie/Donut, Bar, Area charts)
- **Routing & HTTP**: React Router v6, Axios with centralized request/error normalization and strict provenance tracking

---

## 2. Installation & Execution

### Prerequisites
- Node.js 18+ (tested on Node v22.23.2 / npm 10.9.8)
- FastAPI backend running at `http://127.0.0.1:8000` for authentication, live provider collection, and persisted application data. If the backend is offline, API-backed features report an unavailable state; the application does not substitute mock observations or risk assessments.

### Setup

```bash
cd frontend
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
npm install
```

### Development Server

```bash
npm run dev
```

Open `http://localhost:5173`.

### Production Type-Check & Build

```bash
npm run build
npm run preview
```

---

## 3. Environment Configuration (`.env.example`)

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_API_PREFIX=/api/v1
VITE_APP_ENV=development
VITE_API_TIMEOUT_MS=12000
```

No backend secrets are exposed in frontend environment variables.

---

## 4. Application Modules & Routes

| Route | Module | Key Capabilities |
| :--- | :--- | :--- |
| `/` | **Public Landing Page** | Hero, Live Intelligence Preview, 6 Disaster Domains, 8 Features, 5-Stage Pipeline, IEEE Research Architecture, Contact & Footer |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | **Authentication & Roles** | FastAPI JWT integration + Simulated Demo Role Switcher (`admin`, `operator`, `environmental_officer`, `citizen`) |
| `/dashboard` | **Command Centre Dashboard** | 6 KPI Metric Cards, Major Interactive Leaflet Map with risk rings/layers/filters, Location Intelligence Panel, Activity Feed |
| `/monitoring` | **Environmental Monitoring** | Open-Meteo weather & air quality triggers, Manual observation form, Multi-region Recharts comparisons, Observation Ledger |
| `/risk-assessment` | **Multi-Disaster Risk Assessment** | 6 Hazard Selector (`flood`, `landslide`, `cyclone`, `earthquake`, `wildfire`, `drought`), RiskGauge, Factor chart, History |
| `/explainable-ai` | **Explainable AI Centre** | Rule-based factor attribution, Evidence Coverage % (explicitly distinguished from probability), Missing features & limitations |
| `/emergency-response` | **Emergency Response Centre** | High/Critical zones, Active alerts, Situation Brief, Contextual Preparedness Recommendations, Facilities & Route links |
| `/hospitals` | **Hospital Discovery** | Interactive OSM Overpass facility map, radius & category filters, capacity verification disclaimer |
| `/routes` | **Route Estimation** | OSRM route geometry, distance & duration, map-click destination, explicit hazard-avoidance limitation warning |
| `/incidents` | **Citizen Incident Reporting** | Validated public report form with image metadata preview, officer triage ledger marked `UNVERIFIED` |
| `/alerts` | **Alert Management Centre** | Severity filters, detail view, live acknowledgement, simulated external notification channel registry |
| `/analytics` | **Analytics & Historical Insights** | Recharts Donut, Bar & Area charts over stored application records |
| `/administration` | **Government Administration** | Operator approval queue, RBAC matrix, ML artifact governance table (`/api/v1/models/status`), system config |
| `/profile`, `/settings` | **Profile & Settings** | Role capabilities, Demo role preview, Dark/Light theme switcher, Reduced Motion toggle, API diagnostics |

---

## 5. Integrated Backend Endpoints

Service adapters in `src/services/` are wired to the following FastAPI endpoints:

- `GET /health` & `GET /api/v1/health` — API & MongoDB health check
- `POST /api/v1/auth/register` — Civilian registration or pending operator request
- `POST /api/v1/auth/login` — Bearer token issuance
- `GET /api/v1/auth/me` — Current authenticated user profile
- `GET /api/v1/auth/admin/operators` & `PATCH .../approve|reject` — Operator governance
- `POST /api/v1/observations` & `GET /api/v1/observations` — Environmental observations
- `POST /api/v1/data-sources/open-meteo/collect` — Weather model collection
- `POST /api/v1/data-sources/open-meteo/air-quality/collect` — Air quality collection
- `POST /api/v1/data-sources/usgs/earthquakes/nearby` — Nearby post-event earthquake events from USGS ComCat
- `POST /api/v1/assessments/run` & `GET /api/v1/assessments` — Multi-hazard assessment & history
- `GET /api/v1/models/status` — Artifact & feature readiness for all 6 hazards
- `GET /api/v1/analytics/summary` — Stored record summary metrics
- `POST /api/v1/incidents` & `GET /api/v1/incidents` — Unverified community incident reporting
- `GET /api/v1/alerts` & `PATCH /api/v1/alerts/{id}/acknowledge` — Alert listing & acknowledgement
- `POST /api/v1/recommendations` — Hazard-specific preparedness guidance
- `POST /api/v1/hospitals/nearby` — OpenStreetMap Overpass facility lookup
- `POST /api/v1/routes/estimate` — OSRM route estimation

---

## 6. Planned Backend APIs & Future Integrations

The frontend includes typed UI interfaces clearly badged `PLANNED INTEGRATION` or `SIMULATED` for future backend work:

1. **Trained ML Artifacts & SHAP Explainability**: Validated supervised models per hazard (`artifacts/models/`) and SHAP/calibration outputs in `app/services/explainability.py`.
2. **Physical Sensor & Satellite Feeds**: Live hydrological river-level gauges, geotechnical soil-moisture IoT streams, DEM slope layers, cyclone best-track feeds, and active `NASA_FIRMS_MAP_KEY` thermal hotspot collection.
3. **Hazard-Aware Routing (`avoid_points`)**: Live road closure overlays and disaster polygon edge-cost penalties in OSRM/GraphHopper.
4. **Incident Verification Workflow**: Operator verification transitions (`PATCH /api/v1/incidents/{id}/verify`) and evidence photo object-storage upload.
5. **Real Notification Dispatchers**: SMS, Email, WhatsApp, and Common Alerting Protocol (CAP) broadcast adapters.
6. **Password Recovery & Full User CRUD**: Tokenized password reset endpoints and full admin user/location management APIs.
