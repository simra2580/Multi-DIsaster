# AegisGrid ML training and free data sources

## Important model-governance rule

AegisGrid currently runs documented rule-based baselines when no trained artifact is installed. Do not describe those baseline scores as trained ML predictions.

The starter trainer creates a **binary classifier** for one hazard at a time. The CSV must contain:
- Numeric feature columns.
- A binary target column with `0 = negative/no recorded outcome` and `1 = positive/recorded outcome`.
- Either a group identifier (such as event ID or region ID) or a timestamp column for held-out validation.

Do not use a row-random split for final disaster-model validation. Keep complete events/regions together or hold out the latest time period to reduce leakage.

## Supported live input features in this starter integration

The currently wired observation-to-model adapter can supply these feature names:
- `temperature_c`
- `humidity_pct`
- `rainfall_mm`
- `wind_speed_kmh`
- `pressure_hpa`

A trained artifact must use only feature columns that are available in the corresponding live observation. If the model expects a feature that is not present, AegisGrid safely returns Unknown instead of inventing a value.

The earthquake feed is integrated separately as **post-event event discovery**. The starter weather-feature trainer does not create an earthquake impact model. Earthquake impact training needs suitable seismic/shaking features (for example magnitude, depth, distance, ShakeMap intensity/site response) and a defensible target such as observed shaking or damage. Do not train a future-earthquake prediction model.

## Train a model locally

From the repository root, create a Python environment and install backend requirements:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Example command (replace the dataset path and column names with a real, licensed dataset):

```powershell
python scripts/train_hazard_model.py --csv "data\flood_training.csv" --hazard flood --target flood_outcome --features rainfall_mm,humidity_pct,temperature_c --time-column observed_at --positive-class-meaning "flood observed in the labelled area and time window"
```

Or use a group-held-out validation split:

```powershell
python scripts/train_hazard_model.py --csv "data\landslide_training.csv" --hazard landslide --target landslide_outcome --features rainfall_mm,humidity_pct --group-column event_id --positive-class-meaning "landslide event recorded for this event group"
```

The trainer writes `artifacts/models/<hazard>_model.joblib`, including a small training-only background sample for local TreeSHAP. It prints held-out accuracy, precision, recall, F1 and (when possible) ROC-AUC. These are evaluation metrics, not proof of operational readiness. Inspect class balance, missingness, geography, date coverage, duplicates, label provenance and calibration before using an artifact.

## Install an artifact in the deployed backend

The backend setting `MODEL_ARTIFACT_DIR` defaults to `artifacts/models`. The trained file must be available at that path in the deployed Render service. A GitHub source deployment does not automatically include files on your laptop. Do not commit private, restricted or very large datasets to the repository.

After placing a validated artifact in the deployed service and setting `MODEL_ENABLED=true`, redeploy and check `GET /api/v1/models/status`. If the artifact is absent, unreadable, or expects unavailable features, AegisGrid must continue to report the model as untrained/unknown.

The Explainable AI module computes **local TreeSHAP** at inference time for each trained-model assessment. The baseline is calculated from the saved training-only background sample; signed feature contributions explain why that individual prediction moved above or below the baseline. Older artifacts without `shap_background` are not considered ready and must be retrained with the current script. SHAP explains model behaviour, not causality. The app must still disclose the dataset provenance, positive-class meaning and held-out metrics.

## Free/public data integrations

| Hazard/data | Source | Intended use | Notes |
|---|---|---|---|
| Recent earthquakes | [USGS GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/v1.0/) and [ComCat API](https://earthquake.usgs.gov/fdsnws/event/1/) | Recent event discovery and historical catalog queries | Event catalog is post-event data; not earthquake prediction. |
| Ground shaking | [USGS ShakeMap](https://earthquake.usgs.gov/data/shakemap/) and [ShakeMap Atlas](https://earthquake.usgs.gov/data/shakemap/atlas/) | Post-event shaking intensity where a product exists | Product availability varies by event and network. |
| Weather | [Open-Meteo](https://open-meteo.com/en/docs) | Temperature, rainfall, wind, pressure | Free API is for non-commercial use; attribute provider and follow fair-use limits. |
| Air quality | [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) | AQI and particulate estimates | Model-derived estimates, not physical sensors. |
| Global disaster alerts | [GDACS API](https://www.gdacs.org/gdacsapi/swagger/index.html) | Global event alerts | Review provider terms and attribute GDACS. |
| Active fire detections | [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) | Satellite hotspot observations | Free MAP_KEY for API use; recent downloadable products may be available without a key. |
| Medical facilities | [OpenStreetMap Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) | Facility discovery | Community-mapped records; not live capacity/availability. |
| Road routes | [OSRM](https://project-osrm.org/) | Ordinary road route geometry/distance/time | Public demo service is best-effort; not hazard-aware evacuation routing. |

Check each provider's current terms, fair-use policy and attribution requirements before a public or commercial client deployment. “Free API” does not mean unlimited or guaranteed uptime.

## Candidate training-data sources

- **Earthquake:** USGS ComCat and ShakeMap products/Atlas. Event catalog features alone do not provide building damage labels. To train an impact model, you need a target and exposure/site data; otherwise train only an event/shaking-intensity task.
- **Wildfire:** NASA FIRMS active-fire observations. A defensible classifier also needs matched non-fire samples and weather/fuel/context features; hotspots alone are not a labelled risk dataset.
- **Flood:** NASA/academic flood extent datasets and documented gauge/precipitation records. Match observations to a clear event/area/time target.
- **Landslide:** NASA Global Landslide Catalog and peer-reviewed inventories, combined with rainfall, terrain and soil/geology features. Verify geographic coverage and label completeness.
- **Cyclone:** Official best-track and intensity archives plus local wind/rainfall/impact observations. Do not infer landfall impact from generic weather alone.
- **Drought:** Long-term precipitation/temperature and vegetation/water-storage indices. A 24-hour weather observation is not sufficient to train drought classification.

For every dataset, inspect its licence, attribution requirements, collection method, geographic/time coverage, target definition, and whether it is suitable for the exact model task. Do not combine incompatible datasets without harmonizing labels and units.

## Client/hackathon disclosure

AegisGrid is a research and decision-support prototype. It must not be represented as an official early-warning authority, earthquake predictor, certified evacuation planner, or source of live hospital capacity. Always show data source, observation time, freshness and limitations.
