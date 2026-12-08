from __future__ import annotations

from datetime import timedelta

from app.core.security import hash_token, verify_password
from app.utils.time_utils import utc_now


def _register_payload(email: str = "citizen1@example.com", role: str = "citizen"):
    return {
        "full_name": "Priya Nair",
        "email": email,
        "phone_number": "+91-9876543210",
        "organization": "Community Watch",
        "designation": "Volunteer",
        "password": "StrongPass#2026",
        "confirm_password": "StrongPass#2026",
        "role": role,
        "region": "Bengaluru",
        "accepted_terms": True,
    }


def test_registration_password_hashing_and_duplicate_rejection(client, mock_db):
    res = client.post("/api/v1/auth/register", json=_register_payload("Citizen1@Example.com"))
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["user"]["email"] == "citizen1@example.com"
    assert data["user"]["email_verified"] is False
    assert data["dev_verification_token"]

    stored = mock_db["users"].find_one({"email": "citizen1@example.com"})
    assert stored is not None
    assert stored["password_hash"] != "StrongPass#2026"
    assert verify_password("StrongPass#2026", stored["password_hash"])

    # Duplicate email rejection
    dup = client.post("/api/v1/auth/register", json=_register_payload("citizen1@example.com"))
    assert dup.status_code == 409


def test_registration_validation_errors(client):
    bad_pw = _register_payload("badpw@example.com")
    bad_pw["password"] = "weak"
    bad_pw["confirm_password"] = "weak"
    assert client.post("/api/v1/auth/register", json=bad_pw).status_code == 422

    mismatch = _register_payload("mismatch@example.com")
    mismatch["confirm_password"] = "DifferentPass#2026"
    assert client.post("/api/v1/auth/register", json=mismatch).status_code == 422

    no_terms = _register_payload("noterms@example.com")
    no_terms["accepted_terms"] = False
    assert client.post("/api/v1/auth/register", json=no_terms).status_code == 422

    admin_attempt = _register_payload("hacker@example.com", role="admin")
    assert client.post("/api/v1/auth/register", json=admin_attempt).status_code == 422


def test_email_verification_blocks_unverified_login_and_activates_on_verify(client, mock_db):
    reg = client.post("/api/v1/auth/register", json=_register_payload("verifyme@example.com"))
    token = reg.json()["dev_verification_token"]

    # Unverified login rejected
    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "verifyme@example.com", "password": "StrongPass#2026"},
    )
    assert blocked.status_code == 403

    # Resend verification issues new token
    resend = client.post("/api/v1/auth/resend-verification", json={"email": "verifyme@example.com"})
    assert resend.status_code == 200
    new_token = resend.json()["dev_verification_token"]
    assert new_token and new_token != token

    # Old token invalidated
    assert client.post("/api/v1/auth/verify-email", json={"token": token}).status_code == 400

    # Verify with latest token
    ok = client.post("/api/v1/auth/verify-email", json={"token": new_token})
    assert ok.status_code == 200
    assert ok.json()["user"]["email_verified"] is True
    assert ok.json()["user"]["status"] == "active"

    # Now login succeeds
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "verifyme@example.com", "password": "StrongPass#2026"},
    )
    assert login.status_code == 200
    body = login.json()
    assert body["access_token"]
    assert body["refresh_token"]


def test_expired_verification_token_rejected(client, mock_db):
    reg = client.post("/api/v1/auth/register", json=_register_payload("expired@example.com"))
    tok = reg.json()["dev_verification_token"]
    mock_db["email_verification_tokens"].update_one(
        {"token_hash": hash_token(tok)},
        {"$set": {"expires_at": utc_now() - timedelta(minutes=5)}},
    )
    res = client.post("/api/v1/auth/verify-email", json={"token": tok})
    assert res.status_code == 400


def test_login_invalid_credentials_refresh_and_logout(client, mock_db):
    reg = client.post("/api/v1/auth/register", json=_register_payload("session@example.com"))
    tok = reg.json()["dev_verification_token"]
    client.post("/api/v1/auth/verify-email", json={"token": tok})

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "session@example.com", "password": "WrongPassword#1"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "session@example.com", "password": "StrongPass#2026"},
    )
    assert login.status_code == 200
    access = login.json()["access_token"]
    refresh = login.json()["refresh_token"]

    # Refresh rotates token
    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert refreshed.status_code == 200
    new_refresh = refreshed.json()["refresh_token"]
    assert new_refresh != refresh

    # Old refresh cannot be reused
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": refresh}).status_code == 401

    # Logout revokes refresh token
    out = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": new_refresh},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert out.status_code == 200
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh}).status_code == 401


def test_password_reset_single_use_and_change_password(client):
    reg = client.post("/api/v1/auth/register", json=_register_payload("reset@example.com"))
    client.post("/api/v1/auth/verify-email", json={"token": reg.json()["dev_verification_token"]})

    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "reset@example.com"})
    assert forgot.status_code == 200
    reset_tok = forgot.json()["dev_reset_token"]
    assert reset_tok

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": reset_tok,
            "new_password": "NewStrongPass#2027",
            "confirm_password": "NewStrongPass#2027",
        },
    )
    assert reset.status_code == 200

    # Single-use: second attempt fails
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": reset_tok,
            "new_password": "AnotherPass#2028",
            "confirm_password": "AnotherPass#2028",
        },
    )
    assert reuse.status_code == 400

    # Login with new password succeeds
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "NewStrongPass#2027"},
    )
    assert login.status_code == 200
    access = login.json()["access_token"]

    # Change password
    chg = client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": "NewStrongPass#2027",
            "new_password": "FinalPass#2029",
            "confirm_password": "FinalPass#2029",
        },
        headers={"Authorization": f"Bearer {access}"},
    )
    assert chg.status_code == 200
