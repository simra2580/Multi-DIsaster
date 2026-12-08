from __future__ import annotations

import getpass
import sys

from app.core.config import get_settings
from app.core.database import ensure_indexes, get_db
from app.core.security import hash_password, validate_password_strength
from app.models.enums import AccountStatus, UserRole
from app.repositories.user_repo import UserRepository
from app.utils.time_utils import utc_now


def main() -> int:
    _ = get_settings()
    db = get_db()
    ensure_indexes(db)
    users = UserRepository(db)

    email = input("Administrator email: ").strip().lower()
    if not email or "@" not in email:
        print("Invalid email address.")
        return 1

    if users.find_by_email(email):
        print("An account with that email already exists.")
        return 1

    full_name = input("Full name: ").strip() or "System Administrator"
    designation = input("Designation [Disaster Management Director]: ").strip() or "Disaster Management Director"
    organization = input("Organization [National Disaster Authority]: ").strip() or "National Disaster Authority"
    phone = input("Phone number [+91-9000000000]: ").strip() or "+91-9000000000"

    password = getpass.getpass("Password (min 10 chars, upper/lower/digit/symbol): ")
    confirm = getpass.getpass("Confirm password: ")
    if password != confirm:
        print("Passwords do not match.")
        return 1

    ok, err = validate_password_strength(password)
    if not ok:
        print(f"Weak password: {err}")
        return 1

    now = utc_now()
    created = users.insert_one(
        {
            "email": email,
            "full_name": full_name,
            "phone_number": phone,
            "organization": organization,
            "designation": designation,
            "password_hash": hash_password(password),
            "role": UserRole.ADMIN.value,
            "status": AccountStatus.ACTIVE.value,
            "email_verified": True,
            "email_verified_at": now,
            "region": "Bengaluru",
            "accepted_terms": True,
            "accepted_terms_at": now,
            "theme_preference": "dark",
            "reduced_motion": False,
            "created_at": now,
            "updated_at": now,
        }
    )
    print(f"Administrator account created successfully: {created['email']} (id={created['id']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
