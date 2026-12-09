from __future__ import annotations

import argparse
import time
from pathlib import Path

import pandas as pd
import requests


ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
HOURLY = "precipitation,relative_humidity_2m,temperature_2m,soil_moisture_0_to_7cm"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build a small positive-event weather-enrichment pilot from NASA COOLR."
    )
    parser.add_argument("--input", default="data/landslide_events.csv")
    parser.add_argument("--output", default="data/landslide_weather_pilot.csv")
    parser.add_argument("--limit", type=int, default=10)
    args = parser.parse_args()

    source = pd.read_csv(args.input)
    source["event_timestamp"] = pd.to_numeric(source["event_date"], errors="coerce")
    source = source.dropna(subset=["event_timestamp", "latitude", "longitude"]).copy()
    source["event_datetime"] = pd.to_datetime(
        source["event_timestamp"], unit="ms", utc=True, errors="coerce"
    )
    source = source.dropna(subset=["event_datetime"])
    source = source.sample(n=min(args.limit, len(source)), random_state=42)

    session = requests.Session()
    rows = []
    for index, event in source.iterrows():
        event_dt = event["event_datetime"]
        start = (event_dt - pd.Timedelta(days=7)).date().isoformat()
        end = event_dt.date().isoformat()
        params = {
            "latitude": float(event["latitude"]),
            "longitude": float(event["longitude"]),
            "start_date": start,
            "end_date": end,
            "hourly": HOURLY,
            "timezone": "UTC",
        }
        try:
            response = session.get(ARCHIVE_URL, params=params, timeout=30)
            response.raise_for_status()
            payload = response.json()
            hourly = payload.get("hourly") or {}
            times = pd.to_datetime(hourly.get("time", []), utc=True, errors="coerce")
            weather = pd.DataFrame({
                "time": times,
                "precipitation": hourly.get("precipitation", []),
                "humidity": hourly.get("relative_humidity_2m", []),
                "temperature": hourly.get("temperature_2m", []),
                "soil_moisture_0_7cm": hourly.get("soil_moisture_0_to_7cm", []),
            }).dropna(subset=["time"])
            cutoff = event_dt + pd.Timedelta(days=1)
            weather = weather[(weather["time"] < cutoff) & (weather["time"] >= event_dt - pd.Timedelta(days=7))]
            last_72h = weather[weather["time"] >= event_dt - pd.Timedelta(days=3)]
            rows.append({
                "event_id": event.get("event_id"),
                "event_date_utc": event_dt.isoformat(),
                "country_name": event.get("country_name"),
                "latitude": float(event["latitude"]),
                "longitude": float(event["longitude"]),
                "landslide_category": event.get("landslide_category"),
                "landslide_trigger": event.get("landslide_trigger"),
                "event_observed": 1,
                "rainfall_72h_mm": pd.to_numeric(last_72h["precipitation"], errors="coerce").sum(min_count=1),
                "rainfall_7d_mm": pd.to_numeric(weather["precipitation"], errors="coerce").sum(min_count=1),
                "humidity_mean_pct": pd.to_numeric(weather["humidity"], errors="coerce").mean(),
                "temperature_mean_c": pd.to_numeric(weather["temperature"], errors="coerce").mean(),
                "soil_moisture_0_7cm_mean": pd.to_numeric(weather["soil_moisture_0_7cm"], errors="coerce").mean(),
                "weather_source": "Open-Meteo Historical Weather API (ERA5/reanalysis grid estimate)",
                "weather_start_date": start,
                "weather_end_date": end,
            })
            print(f"[{len(rows)}/{len(source)}] enriched {event.get('event_id')} ({event.get('country_name')})")
        except Exception as exc:
            print(f"[SKIP] event {event.get('event_id')}: {exc}")
        time.sleep(0.2)

    result = pd.DataFrame(rows)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(output, index=False)
    print(f"\nSaved {len(result)} enriched reported events to {output}")
    print("IMPORTANT: This is a positive-event pilot only, NOT a binary training dataset.")
    print("Do not pass this file to train_hazard_model.py; verified negatives/background samples are still required.")


if __name__ == "__main__":
    main()
