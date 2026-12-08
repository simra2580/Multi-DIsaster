from __future__ import annotations

from datetime import datetime
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class MessageResponse(BaseModel):
    message: str
    detail: Optional[str] = None


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    limit: int
    offset: int


class HealthResponse(BaseModel):
    status: str
    api_online: bool
    database_connected: bool
    database_error: Optional[str] = None
    environment: str
    smtp_configured: bool
    checked_at: datetime
