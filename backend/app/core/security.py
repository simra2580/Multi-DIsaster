from __future__ import annotations

import hashlib
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta
from typing import Deque, Dict, Optional, Tuple

import jwt
from fastapi import HTTPException, Request, status
from pwdlib import PasswordHash

from app.core.config import get_settings
from app.utils.time_utils import utc_now

password_hasher = PasswordHash.recommended()


def validate_password_strength(password: str) -> Tuple[bool, Optional[str]]:
    if len(password) < 10:
        return False, "Password must be at least 10 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"[0-9]", password):
        return False, "Password must contain at least one digit."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "Password must contain at least one special character."
    return True, None


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return password_hasher.verify(plain_password, hashed_password)
    except Exception:
        return False


def generate_opaque_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(
    subject: str,
    role: str,
    email: str,
    expires_minutes: Optional[int] = None,
) -> Tuple[str, int]:
    settings = get_settings()
    ttl = expires_minutes or settings.AUTH_ACCESS_TOKEN_MINUTES
    now = utc_now()
    exp = now + timedelta(minutes=ttl)
    payload = {
        "sub": subject,
        "role": role,
        "email": email,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "jti": secrets.token_hex(12),
    }
    token = jwt.encode(payload, settings.jwt_signing_key, algorithm=settings.AUTH_ALGORITHM)
    return token, ttl * 60


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_signing_key,
            algorithms=[settings.AUTH_ALGORITHM],
        )
        if payload.get("type") != "access" or not payload.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid access token payload.",
            )
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


class InMemoryRateLimiter:
    """Sliding-window rate limiter for authentication & sensitive endpoints."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, key: str, max_per_minute: int) -> None:
        now = time.monotonic()
        cutoff = now - 60.0
        bucket = self._hits[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_per_minute:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many authentication requests. Please wait a minute and retry.",
            )
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


auth_rate_limiter = InMemoryRateLimiter()


def enforce_auth_rate_limit(request: Request, scope: str = "auth") -> None:
    settings = get_settings()
    if settings.ENVIRONMENT.lower() == "test":
        return
    client_host = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(f"{scope}:{client_host}", settings.AUTH_RATE_LIMIT_PER_MINUTE)
