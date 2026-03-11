"""Pydantic v2 request/response schemas for Kalsangati."""

from __future__ import annotations

import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, computed_field


# ═══════════════════════════════════════════════════════════════════════════
# Activity
# ═══════════════════════════════════════════════════════════════════════════
class ActivityCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    color_hex: str = Field(default="#6366f1", pattern=r"^#[0-9a-fA-F]{6}$")


class ActivityUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    color_hex: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color_hex: str
    created_at: datetime.datetime


# ═══════════════════════════════════════════════════════════════════════════
# Niyam
# ═══════════════════════════════════════════════════════════════════════════
class NiyamCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    is_active: bool = False


class NiyamOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    is_active: bool
    created_at: datetime.datetime
    blocks: List[NiyamBlockOut] = []


# ═══════════════════════════════════════════════════════════════════════════
# NiyamBlock
# ═══════════════════════════════════════════════════════════════════════════
class NiyamBlockCreate(BaseModel):
    niyam_id: Optional[int] = None
    activity_id: int
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: datetime.time
    end_time: datetime.time


class NiyamBlockOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    niyam_id: int
    activity_id: int
    day_of_week: int
    start_time: datetime.time
    end_time: datetime.time

    @computed_field  # type: ignore[misc]
    @property
    def planned_minutes(self) -> int:
        """Compute the duration between start_time and end_time in minutes."""
        today = datetime.date.today()
        start_dt = datetime.datetime.combine(today, self.start_time)
        end_dt = datetime.datetime.combine(today, self.end_time)
        delta = end_dt - start_dt
        return int(delta.total_seconds() // 60)


# ═══════════════════════════════════════════════════════════════════════════
# Session
# ═══════════════════════════════════════════════════════════════════════════
class SessionCreate(BaseModel):
    activity_id: int
    label: Optional[str] = None
    date: datetime.date
    start_time: datetime.time
    end_time: datetime.time
    duration_minutes: int = Field(..., gt=0)
    source: str = Field(default="manual", pattern=r"^(manual|csv_import)$")


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_id: int
    label: Optional[str]
    date: datetime.date
    start_time: datetime.time
    end_time: datetime.time
    duration_minutes: int
    source: str
    created_at: datetime.datetime


class CSVImportResult(BaseModel):
    total_rows: int = 0
    imported: int = 0
    skipped: int = 0
    errors: List[str] = []


# ═══════════════════════════════════════════════════════════════════════════
# Label
# ═══════════════════════════════════════════════════════════════════════════
class LabelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    raw_label: str
    activity_id: Optional[int]


class LabelUpdate(BaseModel):
    activity_id: Optional[int] = None


# ═══════════════════════════════════════════════════════════════════════════
# Analytics
# ═══════════════════════════════════════════════════════════════════════════
class ActivityMinutes(BaseModel):
    """Minutes spent on a single activity (used inside analytics responses)."""

    activity_id: int
    activity_name: str
    color_hex: str
    total_minutes: int


class ActivityStreak(BaseModel):
    """Streak information for a given activity."""

    activity_id: int
    activity_name: str
    current_streak_days: int = 0
    longest_streak_days: int = 0
    last_session_date: Optional[datetime.date] = None


class TodayAnalytics(BaseModel):
    """Summary for the current day."""

    date: datetime.date
    total_minutes: int = 0
    activities: List[ActivityMinutes] = []


class DayAnalytics(BaseModel):
    """Per-day breakdown used inside week analytics."""

    date: datetime.date
    total_minutes: int = 0
    activities: List[ActivityMinutes] = []


class WeekAnalytics(BaseModel):
    """Summary for a given ISO week."""

    week_start: datetime.date
    week_end: datetime.date
    total_minutes: int = 0
    daily: List[DayAnalytics] = []
    activities: List[ActivityMinutes] = []


class MonthAnalytics(BaseModel):
    """Summary for a given month."""

    year: int
    month: int
    total_minutes: int = 0
    daily: List[DayAnalytics] = []
    activities: List[ActivityMinutes] = []


class PlannedVsActual(BaseModel):
    """Planned (niyam) vs actual (sessions) comparison per activity."""

    activity_id: int
    activity_name: str
    color_hex: str
    planned_minutes: int = 0
    actual_minutes: int = 0
    difference_minutes: int = 0


class OverviewAnalytics(BaseModel):
    """High-level overview analytics."""

    today: TodayAnalytics
    week: WeekAnalytics
    streaks: List[ActivityStreak] = []
    planned_vs_actual: List[PlannedVsActual] = []


# ---------------------------------------------------------------------------
# Forward-reference resolution (NiyamOut ↔ NiyamBlockOut)
# ---------------------------------------------------------------------------
NiyamOut.model_rebuild()
