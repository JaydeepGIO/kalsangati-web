"""Activities router – CRUD for Activity resources."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, delete, update
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Activity
from schemas import ActivityCreate, ActivityOut, ActivityUpdate

router = APIRouter(prefix="/api/activities", tags=["Activities"])


@router.get("/", response_model=list[ActivityOut])
async def list_activities(db: AsyncSession = Depends(get_db)):
    """Return all activities ordered by name."""
    result = await db.execute(select(Activity).order_by(Activity.name))
    activities = result.scalars().all()
    return activities


@router.post("/", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new activity."""
    # Check for duplicate name
    existing = await db.execute(
        select(Activity).where(Activity.name == payload.name)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Activity with name '{payload.name}' already exists.",
        )

    activity = Activity(name=payload.name, color_hex=payload.color_hex)
    db.add(activity)
    await db.flush()
    await db.refresh(activity)
    return activity


@router.put("/{id}", response_model=ActivityOut)
async def update_activity(
    id: int,
    payload: ActivityUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing activity."""
    result = await db.execute(select(Activity).where(Activity.id == id))
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Activity {id} not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return activity

    # If renaming, check uniqueness
    if "name" in update_data:
        dup = await db.execute(
            select(Activity).where(
                Activity.name == update_data["name"], Activity.id != id
            )
        )
        if dup.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Activity with name '{update_data['name']}' already exists.",
            )

    await db.execute(
        update(Activity).where(Activity.id == id).values(**update_data)
    )
    await db.flush()
    await db.refresh(activity)
    return activity


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_activity(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete an activity by id."""
    result = await db.execute(select(Activity).where(Activity.id == id))
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Activity {id} not found.",
        )

    await db.execute(delete(Activity).where(Activity.id == id))
    await db.flush()
    return None
