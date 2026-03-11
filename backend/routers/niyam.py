"""Niyam router – manage schedules (niyam) and their time blocks."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, delete, update
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Niyam, NiyamBlock
from schemas import NiyamCreate, NiyamOut, NiyamBlockCreate, NiyamBlockOut

router = APIRouter(prefix="/api/niyam", tags=["Niyam"])


# ── Niyam CRUD ────────────────────────────────────────────────────────────


@router.get("/", response_model=list[NiyamOut])
async def list_niyam(db: AsyncSession = Depends(get_db)):
    """Return all niyam schedules with their blocks eagerly loaded."""
    result = await db.execute(
        select(Niyam)
        .options(selectinload(Niyam.blocks))
        .order_by(Niyam.created_at.desc())
    )
    return result.scalars().all()


@router.post("/", response_model=NiyamOut, status_code=status.HTTP_201_CREATED)
async def create_niyam(
    payload: NiyamCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new niyam schedule."""
    niyam = Niyam(name=payload.name, is_active=payload.is_active)

    # If this new niyam should be active, deactivate all others first
    if payload.is_active:
        await db.execute(
            update(Niyam).values(is_active=False)
        )

    db.add(niyam)
    await db.flush()
    await db.refresh(niyam, attribute_names=["blocks"])
    return niyam


@router.put("/{id}/activate", response_model=NiyamOut)
async def activate_niyam(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Set the given niyam as active, deactivating all others."""
    result = await db.execute(
        select(Niyam)
        .where(Niyam.id == id)
        .options(selectinload(Niyam.blocks))
    )
    niyam = result.scalar_one_or_none()
    if not niyam:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Niyam {id} not found.",
        )

    # Deactivate all niyams
    await db.execute(update(Niyam).values(is_active=False))
    # Activate the target niyam
    await db.execute(
        update(Niyam).where(Niyam.id == id).values(is_active=True)
    )
    await db.flush()
    await db.refresh(niyam, attribute_names=["blocks"])
    return niyam


# ── NiyamBlock CRUD ───────────────────────────────────────────────────────


@router.get("/{id}/blocks", response_model=list[NiyamBlockOut])
async def get_niyam_blocks(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Return all time blocks for a given niyam."""
    # Verify niyam exists
    niyam_result = await db.execute(select(Niyam).where(Niyam.id == id))
    if not niyam_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Niyam {id} not found.",
        )

    result = await db.execute(
        select(NiyamBlock)
        .where(NiyamBlock.niyam_id == id)
        .order_by(NiyamBlock.day_of_week, NiyamBlock.start_time)
    )
    return result.scalars().all()


@router.post("/{id}/blocks", response_model=NiyamBlockOut, status_code=status.HTTP_201_CREATED)
async def create_niyam_block(
    id: int,
    payload: NiyamBlockCreate,
    db: AsyncSession = Depends(get_db),
):
    """Add a time block to a niyam."""
    # Verify niyam exists
    niyam_result = await db.execute(select(Niyam).where(Niyam.id == id))
    if not niyam_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Niyam {id} not found.",
        )

    block = NiyamBlock(
        niyam_id=id,
        activity_id=payload.activity_id,
        day_of_week=payload.day_of_week,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    db.add(block)
    await db.flush()
    await db.refresh(block)
    return block


@router.delete("/blocks/{block_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_niyam_block(
    block_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Remove a time block."""
    result = await db.execute(
        select(NiyamBlock).where(NiyamBlock.id == block_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"NiyamBlock {block_id} not found.",
        )

    await db.execute(delete(NiyamBlock).where(NiyamBlock.id == block_id))
    await db.flush()
    return None
