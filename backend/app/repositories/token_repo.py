from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from pymongo.database import Database

from app.core.database import serialize_doc
from app.utils.time_utils import utc_now


class TokenRepository:
    def __init__(self, db: Database) -> None:
        self.refresh = db["refresh_tokens"]
        self.verification = db["email_verification_tokens"]
        self.password_reset = db["password_reset_tokens"]

    # Refresh tokens
    def store_refresh_token(
        self,
        user_id: str,
        token_hash: str,
        expires_at: datetime,
    ) -> Dict[str, Any]:
        doc = {
            "user_id": user_id,
            "token_hash": token_hash,
            "revoked": False,
            "expires_at": expires_at,
            "created_at": utc_now(),
        }
        res = self.refresh.insert_one(doc)
        return serialize_doc(self.refresh.find_one({"_id": res.inserted_id})) or doc

    def find_valid_refresh_token(self, token_hash: str) -> Optional[Dict[str, Any]]:
        doc = self.refresh.find_one({"token_hash": token_hash, "revoked": False})
        return serialize_doc(doc)

    def revoke_refresh_token(self, token_hash: str) -> None:
        self.refresh.update_one(
            {"token_hash": token_hash},
            {"$set": {"revoked": True, "revoked_at": utc_now()}},
        )

    def revoke_all_user_refresh_tokens(self, user_id: str) -> None:
        self.refresh.update_many(
            {"user_id": user_id, "revoked": False},
            {"$set": {"revoked": True, "revoked_at": utc_now()}},
        )

    # Email verification tokens
    def store_verification_token(
        self,
        user_id: str,
        email: str,
        token_hash: str,
        expires_at: datetime,
    ) -> None:
        # Invalidate previous unused verification tokens for this user
        self.verification.update_many(
            {"user_id": user_id, "used": False},
            {"$set": {"used": True, "invalidated_at": utc_now()}},
        )
        self.verification.insert_one(
            {
                "user_id": user_id,
                "email": email,
                "token_hash": token_hash,
                "used": False,
                "expires_at": expires_at,
                "created_at": utc_now(),
            }
        )

    def find_verification_token(self, token_hash: str) -> Optional[Dict[str, Any]]:
        doc = self.verification.find_one({"token_hash": token_hash, "used": False})
        return serialize_doc(doc)

    def mark_verification_used(self, token_hash: str) -> None:
        self.verification.update_one(
            {"token_hash": token_hash},
            {"$set": {"used": True, "used_at": utc_now()}},
        )

    # Password reset tokens
    def store_password_reset_token(
        self,
        user_id: str,
        email: str,
        token_hash: str,
        expires_at: datetime,
    ) -> None:
        self.password_reset.update_many(
            {"user_id": user_id, "used": False},
            {"$set": {"used": True, "invalidated_at": utc_now()}},
        )
        self.password_reset.insert_one(
            {
                "user_id": user_id,
                "email": email,
                "token_hash": token_hash,
                "used": False,
                "expires_at": expires_at,
                "created_at": utc_now(),
            }
        )

    def find_password_reset_token(self, token_hash: str) -> Optional[Dict[str, Any]]:
        doc = self.password_reset.find_one({"token_hash": token_hash, "used": False})
        return serialize_doc(doc)

    def mark_password_reset_used(self, token_hash: str) -> None:
        self.password_reset.update_one(
            {"token_hash": token_hash},
            {"$set": {"used": True, "used_at": utc_now()}},
        )
