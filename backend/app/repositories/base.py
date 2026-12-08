from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
from pymongo import DESCENDING
from pymongo.collection import Collection
from pymongo.database import Database

from app.core.database import serialize_doc


def to_object_id(id_str: str) -> Any:
    return ObjectId(id_str) if ObjectId.is_valid(id_str) else id_str


class BaseRepository:
    def __init__(self, db: Database, collection_name: str) -> None:
        self.db = db
        self.collection: Collection = db[collection_name]

    def insert_one(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        res = self.collection.insert_one(doc)
        created = self.collection.find_one({"_id": res.inserted_id})
        out = serialize_doc(created)
        assert out is not None
        return out

    def find_by_id(self, id_str: str) -> Optional[Dict[str, Any]]:
        doc = self.collection.find_one({"_id": to_object_id(id_str)})
        return serialize_doc(doc)

    def find_paginated(
        self,
        query: Optional[Dict[str, Any]] = None,
        limit: int = 50,
        offset: int = 0,
        sort_field: str = "created_at",
        sort_dir: int = DESCENDING,
    ) -> Tuple[List[Dict[str, Any]], int]:
        q = query or {}
        total = self.collection.count_documents(q)
        cursor = (
            self.collection.find(q)
            .sort(sort_field, sort_dir)
            .skip(offset)
            .limit(limit)
        )
        items = [serialize_doc(d) for d in cursor if d is not None]
        return [i for i in items if i is not None], total

    def update_by_id(self, id_str: str, update_fields: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        self.collection.update_one({"_id": to_object_id(id_str)}, {"$set": update_fields})
        return self.find_by_id(id_str)
