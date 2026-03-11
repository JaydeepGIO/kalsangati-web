"""Sessions router – log, list, delete sessions and import from CSV."""

from __future__ import annotations

import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Session_
from schemas import SessionCreate, SessionOut, CSVImportResult
from services.csv_import_service import parse_and_import_csv

router = APIRouter(prefix="/api/sessions", tags=["Sessions"])


@router.get("/", response_model=list[SessionOut])
async def list_sessions(
    start: Optional[datetime.date] = Query(default=None, description="Filter from date (inclusive)"),
    end: Optional[datetime.date] = Query(default=None, description="Filter to date (inclusive)"),
    db: AsyncSession = Depends(get_db),
):
    """Return sessions with optional date range filtering."""
    stmt = select(Session_).options(selectinload(Session_.activity))

    if start is not None:
        stmt = stmt.where(Session_.date >= start)
    if end is not None:
        stmt = stmt.where(Session_.date <= end)

    stmt = stmt.order_by(Session_.date.desc(), Session_.start_time.desc())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: SessionCreate,
    db: AsyncSession = Depends(get_db),
):
    """Manually log a new session."""
    session = Session_(
        activity_id=payload.activity_id,
        label=payload.label,
        date=payload.date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        duration_minutes=payload.duration_minutes,
        source=payload.source,
    )
    db.add(session)
    await db.flush()
    await db.refresh(session)
    return session


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a session by id."""
    result = await db.execute(select(Session_).where(Session_.id == id))
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Session {id} not found.",
        )

    await db.execute(delete(Session_).where(Session_.id == id))
    await db.flush()
    return None


@router.post("/import-csv", response_model=CSVImportResult)
async def import_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Upload a CSV file and import sessions.

    The CSV is parsed by the csv_import_service which resolves labels
    to activities and creates Session_ rows. Unknown labels are saved
    to the Label table for manual mapping.

    Returns a summary with counts of imported, skipped, and error rows.
    """
    content = await file.read()
    text = content.decode("utf-8-sig")  # handle BOM from Excel exports

    result = await parse_and_import_csv(db, text)
    return result
