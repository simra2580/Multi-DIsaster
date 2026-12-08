"""
Development-only synthetic seed script.
Explicitly marks every generated record with `synthetic_seed: true` and `source: "[SYNTHETIC DEV SEED]"`.
Never run automatically in production.
"""
from __future__ import annotations

import os
import sys

from app.core.config import get_settings
from app.core.database import ensure_indexes, get_db
from app.core.security import hash_password
from app.models.enums import AccountStatus, HazardType, IncidentStatus, UserRole
from app.repositories.user_repo import UserRepository
from app.utils.time_utils import utc_now


def main() -> int:
    settings = get_settings()
    if settings.ENVIRONMENT.lower() == "production":
        print("Refusing to seed synthetic records in production environment.")
        return 1

    db = get_db()
    ensure_indexes(db)
    users = UserRepository(db)
    now = utc_now()

    dev_password = os.environ.get("DEV_SEED_PASSWORD", "DevSeed#2026!")
    seed_accounts = [
        ("admin@aegisgrid.dev", "Dr. Kavita Rao", UserRole.ADMIN, "National Disaster Directorate", "Director"),
        ("operator@aegisgrid.dev", "Rohan Deshmukh", UserRole.OPERATOR, "State EOC", "Response Officer"),
        ("env@aegisgrid.dev", "Meera Krishnan", UserRole.ENVIRONMENTAL_OFFICER, "Env Lab", "Monitoring Officer"),
        ("citizen@aegisgrid.dev", "Arjun Nair", UserRole.CITIZEN, "Community", "Public User"),
    ]

    for email, name, role, org, desig in seed_accounts:
        if not users.find_by_email(email):
            users.insert_one(
                {
                    "email": email,
                    "full_name": name,
                    "phone_number": "+91-9000000001",
                    "organization": org,
                    "designation": desig,
                    "password_hash": hash_password(dev_password),
                    "role": role.value,
                    "status": AccountStatus.ACTIVE.value,
                    "email_verified": True,
                    "email_verified_at": now,
                    "region": "Bengaluru",
                    "accepted_terms": True,
                    "accepted_terms_at": now,
                    "theme_preference": "dark",
                    "reduced_motion": False,
                    "synthetic_seed": True,
                    "created_at": now,
                    "updated_at": now,
                }
            )
            print(f"Seeded synthetic user: {email} ({role.value})")

    if db["observations"].count_documents({"synthetic_seed": True}) == 0:
        db["observations"].insert_one(
            {
                "region": "Wayanad",
                "latitude": 11.6854,
                "longitude": 76.1320,
                "observation_type": "synthetic_dev_snapshot",
                "observed_at": now,
                "source": "[SYNTHETIC DEV SEED] Manual Test Snapshot",
                "source_type": "manual_entry",
                "quality_status": "unverified_manual",
                "temperature_c": 23.4,
                "humidity_pct": 92.0,
                "rainfall_mm": 44.0,
                "wind_speed_kmh": 31.0,
                "pressure_hpa": 1004.0,
                "notes": "Synthetic development seed record for local UI testing.",
                "synthetic_seed": True,
                "created_at": now,
            }
        )
        print("Seeded 1 synthetic observation.")

    if db["incidents"].count_documents({"synthetic_seed": True}) == 0:
        db["incidents"].insert_one(
            {
                "hazard_type": HazardType.FLOOD.value,
                "region": "Bengaluru",
                "latitude": 12.9716,
                "longitude": 77.5946,
                "severity": "moderate",
                "description": "[SYNTHETIC DEV SEED] Sample drainage waterlogging report for workflow testing.",
                "reported_at": now,
                "reporter_name": "Arjun Nair",
                "status": IncidentStatus.SUBMITTED.value,
                "synthetic_seed": True,
                "updated_at": now,
            }
        )
        print("Seeded 1 synthetic incident.")

    print("Development seeding complete.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
