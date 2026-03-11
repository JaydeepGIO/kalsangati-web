"""Labels router – manage CSV label → activity mappings."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, delete, update
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Label
from schemas import LabelOut, LabelUpdate

router = APIRouter(prefix="/api/labels", tags=["Labels"])


@router.get("/", response_model=list[LabelOut])
async def list_labels(db: AsyncSession = Depends(get_db)):
    """Return all label mappings, eagerly loading the related activity."""
    result = await db.execute(
        select(Label)
        .options(selectinload(Label.activity))
        .order_by(Label.raw_label)
    )
    return result.scalars().all()


@router.put("/{id}", response_model=LabelOut)
async def update_label(
    id: int,
    payload: LabelUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a label mapping (set the activity_id)."""
    result = await db.execute(select(Label).where(Label.id == id))
    label = result.scalar_one_or_none()
    if not label:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Label {id} not found.",
        )

    await db.execute(
        update(Label)
        .where(Label.id == id)
        .values(activity_id=payload.activity_id)
    )
    await db.flush()
    await db.refresh(label)
    return label


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_label(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a label mapping."""
    result = await db.execute(select(Label).where(Label.id == id))
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Label {id} not found.",
        )

    await db.execute(delete(Label).where(Label.id == id))
    await db.flush()
    return None
