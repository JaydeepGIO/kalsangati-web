"""SQLAlchemy 2.0-style ORM models for Kalsangati."""

from __future__ import annotations

import datetime
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Time,
    func,
)
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


# ---------------------------------------------------------------------------
# Activity
# ---------------------------------------------------------------------------
class Activity(Base):
    __tablename__ = "activity"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False, default="#6366f1")
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # relationships
    niyam_blocks: Mapped[List[NiyamBlock]] = relationship(
        "NiyamBlock", back_populates="activity", lazy="selectin"
    )
    sessions: Mapped[List[Session_]] = relationship(
        "Session_", back_populates="activity", lazy="selectin"
    )
    labels: Mapped[List[Label]] = relationship(
        "Label", back_populates="activity", lazy="selectin"
    )

    def __repr__(self) -> str:
        return f"<Activity id={self.id} name={self.name!r}>"


# ---------------------------------------------------------------------------
# Niyam  (schedule / routine)
# ---------------------------------------------------------------------------
class Niyam(Base):
    __tablename__ = "niyam"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # relationships
    blocks: Mapped[List[NiyamBlock]] = relationship(
        "NiyamBlock", back_populates="niyam", lazy="selectin", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Niyam id={self.id} name={self.name!r}>"


# ---------------------------------------------------------------------------
# NiyamBlock  (a single time-block inside a niyam)
# ---------------------------------------------------------------------------
class NiyamBlock(Base):
    __tablename__ = "niyam_block"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    niyam_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("niyam.id", ondelete="CASCADE"), nullable=False
    )
    activity_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("activity.id", ondelete="CASCADE"), nullable=False
    )
    day_of_week: Mapped[int] = mapped_column(
        Integer, nullable=False, comment="0=Monday … 6=Sunday"
    )
    start_time: Mapped[datetime.time] = mapped_column(Time, nullable=False)
    end_time: Mapped[datetime.time] = mapped_column(Time, nullable=False)

    # relationships
    niyam: Mapped[Niyam] = relationship("Niyam", back_populates="blocks")
    activity: Mapped[Activity] = relationship("Activity", back_populates="niyam_blocks")

    # computed property --------------------------------------------------
    @hybrid_property
    def planned_minutes(self) -> int:
        """Duration of the block in minutes (Python-side)."""
        today = datetime.date.today()
        start_dt = datetime.datetime.combine(today, self.start_time)
        end_dt = datetime.datetime.combine(today, self.end_time)
        delta = end_dt - start_dt
        return int(delta.total_seconds() // 60)

    def __repr__(self) -> str:
        return (
            f"<NiyamBlock id={self.id} day={self.day_of_week} "
            f"{self.start_time}-{self.end_time}>"
        )


# ---------------------------------------------------------------------------
# Session  (a recorded activity session)
# ---------------------------------------------------------------------------
class Session_(Base):
    __tablename__ = "session"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    activity_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("activity.id", ondelete="CASCADE"), nullable=False
    )
    label: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    start_time: Mapped[datetime.time] = mapped_column(Time, nullable=False)
    end_time: Mapped[datetime.time] = mapped_column(Time, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    source: Mapped[str] = mapped_column(
        String(20), nullable=False, default="manual", comment="'manual' or 'csv_import'"
    )
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # relationships
    activity: Mapped[Activity] = relationship("Activity", back_populates="sessions")

    def __repr__(self) -> str:
        return (
            f"<Session_ id={self.id} activity_id={self.activity_id} "
            f"date={self.date} {self.start_time}-{self.end_time}>"
        )


# ---------------------------------------------------------------------------
# Label  (maps a raw CSV label → activity)
# ---------------------------------------------------------------------------
class Label(Base):
    __tablename__ = "label"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    raw_label: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    activity_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("activity.id", ondelete="SET NULL"), nullable=True
    )

    # relationships
    activity: Mapped[Optional[Activity]] = relationship("Activity", back_populates="labels")

    def __repr__(self) -> str:
        return f"<Label id={self.id} raw_label={self.raw_label!r}>"
