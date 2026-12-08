from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from pymongo import DESCENDING
from pymongo.database import Database

from app.core.database import serialize_doc
from app.repositories.base import BaseRepository, to_object_id


class UserRepository(BaseRepository):
    def __init__(self, db: Database) -> None:
        super().__init__(db, "users")

    def find_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        doc = self.collection.find_one({"email": email.strip().lower()})
        return serialize_doc(doc)

    def list_users(
        self,
        role: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q: Dict[str, Any] = {}
        if role:
            q["role"] = role
        if status:
            q["status"] = status
        return self.find_paginated(q, limit=limit, offset=offset, sort_field="created_at", sort_dir=DESCENDING)

    def update_user(self, user_id: str, fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        self.collection.update_one({"_id": to_object_id(user_id)}, {"$set": fields})
        return self.find_by_id(user_id)
