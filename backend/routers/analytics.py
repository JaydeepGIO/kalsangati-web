"""Analytics router – week, today, and streak endpoints."""

from __future__ import annotations

import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from services.analytics_service import (
    get_week_analytics,
    get_today_analytics,
    get_streaks,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/week")
async def week_analytics(
    date: str = Query(
        default=None,
        description="ISO date (YYYY-MM-DD) within the target week. Defaults to today.",
    ),
    db: AsyncSession = Depends(get_db),
):
    """Return planned-vs-actual analytics for the Mon–Sun week containing *date*."""
    if date is None:
        date = datetime.date.today().isoformat()
    return await get_week_analytics(db, date)


@router.get("/today")
async def today_analytics(db: AsyncSession = Depends(get_db)):
    """Return today's niyam blocks, sessions, and adherence score."""
    return await get_today_analytics(db)


@router.get("/streaks")
async def streaks(db: AsyncSession = Depends(get_db)):
    """Return per-activity streak information."""
    return await get_streaks(db)
