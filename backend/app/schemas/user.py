from __future__ import annotations

from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import AccountStatus, UserRole


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    phone_number: Optional[str] = None
    organization: Optional[str] = None
    designation: Optional[str] = None
    role: UserRole
    status: AccountStatus
    email_verified: bool
    region: Optional[str] = None
    theme_preference: str = "dark"
    reduced_motion: bool = False
    created_at: datetime
    updated_at: Optional[datetime] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone_number: Optional[str] = Field(default=None, min_length=7, max_length=24)
    organization: Optional[str] = Field(default=None, max_length=150)
    designation: Optional[str] = Field(default=None, min_length=2, max_length=120)
    region: Optional[str] = Field(default=None, max_length=100)
    theme_preference: Optional[str] = Field(default=None, pattern="^(dark|light)$")
    reduced_motion: Optional[bool] = None


class AdminUserRoleStatusUpdate(BaseModel):
    role: Optional[UserRole] = None
    status: Optional[AccountStatus] = None
    reason: Optional[str] = Field(default=None, max_length=300)


class RolePermissionMatrixOut(BaseModel):
    matrix: Dict[str, List[str]]
