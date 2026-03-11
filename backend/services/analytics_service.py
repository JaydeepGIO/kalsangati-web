"""
Analytics service for Kalsangati.

Provides weekly analytics, daily analytics, and streak calculations
using SQLAlchemy async sessions against Activity, Niyam, NiyamBlock,
and Session_ models.
"""

from datetime import date, datetime, timedelta, time
from collections import defaultdict

from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from models import Activity, Niyam, NiyamBlock, Session_


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _monday_of(d: date) -> date:
    """Return the Monday of the ISO week containing *d*."""
    return d - timedelta(days=d.weekday())


def _sunday_of(d: date) -> date:
    """Return the Sunday of the ISO week containing *d*."""
    return _monday_of(d) + timedelta(days=6)


def _blocks_planned_minutes(blocks: list[NiyamBlock]) -> dict[int, float]:
    """Sum planned minutes per activity_id from a list of NiyamBlock rows."""
    planned: dict[int, float] = defaultdict(float)
    for b in blocks:
        start_dt = datetime.combine(date.today(), b.start_time)
        end_dt = datetime.combine(date.today(), b.end_time)
        diff = (end_dt - start_dt).total_seconds() / 60.0
        if diff > 0:
            planned[b.activity_id] += diff
    return dict(planned)


# ---------------------------------------------------------------------------
# Week analytics
# ---------------------------------------------------------------------------

async def get_week_analytics(db, date_str: str) -> dict:
    """
    Compute analytics for the Mon–Sun week that contains *date_str*
    (ISO format ``YYYY-MM-DD``).

    Returns a dict with keys:
        planned_by_activity, actual_by_activity, daily_actual,
        adherence_score, unplanned_sessions, gap_by_activity
    """
    target = date.fromisoformat(date_str)
    monday = _monday_of(target)
    sunday = _sunday_of(target)

    # ---- Active niyam + its blocks (eager-load activity on each block) ----
    niyam_stmt = (
        select(Niyam)
        .where(Niyam.is_active == True)  # noqa: E712
        .options(selectinload(Niyam.blocks).selectinload(NiyamBlock.activity))
        .limit(1)
    )
    niyam_result = await db.execute(niyam_stmt)
    active_niyam: Niyam | None = niyam_result.scalar_one_or_none()

    blocks: list[NiyamBlock] = active_niyam.blocks if active_niyam else []

    # ---- Planned minutes by activity (across the full week) ---------------
    # Each block applies once per matching day_of_week in the week.
    planned_map: dict[int, float] = defaultdict(float)
    # Also build a lookup: (activity_id, day_of_week) for unplanned detection
    planned_day_activities: dict[int, set[int]] = defaultdict(set)  # day -> set of activity_ids

    for b in blocks:
        start_dt = datetime.combine(date.today(), b.start_time)
        end_dt = datetime.combine(date.today(), b.end_time)
        block_mins = (end_dt - start_dt).total_seconds() / 60.0
        if block_mins <= 0:
            continue
        planned_map[b.activity_id] += block_mins
        planned_day_activities[b.day_of_week].add(b.activity_id)

    # ---- Activity lookup (id -> Activity) ---------------------------------
    activity_ids_in_plan = set(planned_map.keys())
    act_stmt = select(Activity)
    act_result = await db.execute(act_stmt)
    all_activities: list[Activity] = list(act_result.scalars().all())
    act_lookup: dict[int, Activity] = {a.id: a for a in all_activities}

    # ---- Sessions in the week ---------------------------------------------
    sess_stmt = (
        select(Session_)
        .where(Session_.date >= monday, Session_.date <= sunday)
        .options(selectinload(Session_.activity))
    )
    sess_result = await db.execute(sess_stmt)
    sessions: list[Session_] = list(sess_result.scalars().all())

    # ---- actual_by_activity -----------------------------------------------
    actual_map: dict[int, float] = defaultdict(float)
    daily_map: dict[tuple[date, int], float] = defaultdict(float)

    for s in sessions:
        mins = s.duration_minutes or 0
        actual_map[s.activity_id] += mins
        daily_map[(s.date, s.activity_id)] += mins

    # Collect all activity ids that appear in either plan or actuals
    all_act_ids = set(planned_map.keys()) | set(actual_map.keys())

    def _act_info(aid: int) -> dict:
        a = act_lookup.get(aid)
        return {
            "activity_id": aid,
            "activity_name": a.name if a else "Unknown",
            "color_hex": a.color_hex if a else "#888888",
        }

    planned_by_activity = [
        {**_act_info(aid), "planned_minutes": planned_map[aid]}
        for aid in planned_map
    ]

    actual_by_activity = [
        {**_act_info(aid), "actual_minutes": actual_map[aid]}
        for aid in actual_map
    ]

    # ---- daily_actual -----------------------------------------------------
    daily_actual = [
        {
            "date": d.isoformat(),
            **_act_info(aid),
            "minutes": mins,
        }
        for (d, aid), mins in sorted(daily_map.items())
    ]

    # ---- adherence_score --------------------------------------------------
    if planned_map:
        scores = []
        for aid, planned_mins in planned_map.items():
            actual_mins = actual_map.get(aid, 0.0)
            scores.append(min(actual_mins, planned_mins) / planned_mins)
        adherence_score = round((sum(scores) / len(scores)) * 100, 2)
    else:
        adherence_score = 0.0

    # ---- unplanned_sessions -----------------------------------------------
    unplanned_sessions = []
    for s in sessions:
        day_of_week = s.date.weekday()  # 0 = Monday
        if s.activity_id not in planned_day_activities.get(day_of_week, set()):
            unplanned_sessions.append({
                "id": s.id,
                "activity_id": s.activity_id,
                "activity_name": s.activity.name if s.activity else "Unknown",
                "color_hex": s.activity.color_hex if s.activity else "#888888",
                "label": s.label,
                "date": s.date.isoformat(),
                "start_time": s.start_time.isoformat() if s.start_time else None,
                "end_time": s.end_time.isoformat() if s.end_time else None,
                "duration_minutes": s.duration_minutes,
                "source": s.source,
            })

    # ---- gap_by_activity --------------------------------------------------
    gap_by_activity = []
    for aid in all_act_ids:
        p = planned_map.get(aid, 0.0)
        a = actual_map.get(aid, 0.0)
        gap = p - a
        gap_pct = round((gap / p) * 100, 2) if p else 0.0
        gap_by_activity.append({
            **_act_info(aid),
            "planned": p,
            "actual": a,
            "gap_minutes": gap,
            "gap_pct": gap_pct,
        })

    return {
        "week_start": monday.isoformat(),
        "week_end": sunday.isoformat(),
        "planned_by_activity": planned_by_activity,
        "actual_by_activity": actual_by_activity,
        "daily_actual": daily_actual,
        "adherence_score": adherence_score,
        "unplanned_sessions": unplanned_sessions,
        "gap_by_activity": gap_by_activity,
    }


# ---------------------------------------------------------------------------
# Today analytics
# ---------------------------------------------------------------------------

async def get_today_analytics(db) -> dict:
    """
    Return today's niyam blocks (from the active niyam, filtered to today's
    day_of_week) and today's sessions, plus an adherence score.
    """
    today = date.today()
    dow = today.weekday()  # 0 = Monday

    # ---- Active niyam blocks for today ------------------------------------
    niyam_stmt = (
        select(Niyam)
        .where(Niyam.is_active == True)  # noqa: E712
        .options(selectinload(Niyam.blocks).selectinload(NiyamBlock.activity))
        .limit(1)
    )
    niyam_result = await db.execute(niyam_stmt)
    active_niyam: Niyam | None = niyam_result.scalar_one_or_none()

    today_blocks: list[NiyamBlock] = []
    if active_niyam:
        today_blocks = [b for b in active_niyam.blocks if b.day_of_week == dow]

    # Serialise blocks
    blocks_out = []
    planned_map: dict[int, float] = defaultdict(float)
    for b in today_blocks:
        start_dt = datetime.combine(today, b.start_time)
        end_dt = datetime.combine(today, b.end_time)
        block_mins = (end_dt - start_dt).total_seconds() / 60.0
        if block_mins > 0:
            planned_map[b.activity_id] += block_mins
        blocks_out.append({
            "id": b.id,
            "niyam_id": b.niyam_id,
            "activity_id": b.activity_id,
            "activity_name": b.activity.name if b.activity else "Unknown",
            "color_hex": b.activity.color_hex if b.activity else "#888888",
            "day_of_week": b.day_of_week,
            "start_time": b.start_time.isoformat() if b.start_time else None,
            "end_time": b.end_time.isoformat() if b.end_time else None,
        })

    # ---- Today's sessions -------------------------------------------------
    sess_stmt = (
        select(Session_)
        .where(Session_.date == today)
        .options(selectinload(Session_.activity))
    )
    sess_result = await db.execute(sess_stmt)
    sessions: list[Session_] = list(sess_result.scalars().all())

    actual_map: dict[int, float] = defaultdict(float)
    sessions_out = []
    for s in sessions:
        mins = s.duration_minutes or 0
        actual_map[s.activity_id] += mins
        sessions_out.append({
            "id": s.id,
            "activity_id": s.activity_id,
            "activity_name": s.activity.name if s.activity else "Unknown",
            "color_hex": s.activity.color_hex if s.activity else "#888888",
            "label": s.label,
            "date": s.date.isoformat(),
            "start_time": s.start_time.isoformat() if s.start_time else None,
            "end_time": s.end_time.isoformat() if s.end_time else None,
            "duration_minutes": s.duration_minutes,
            "source": s.source,
        })

    # ---- Adherence score --------------------------------------------------
    if planned_map:
        scores = []
        for aid, planned_mins in planned_map.items():
            actual_mins = actual_map.get(aid, 0.0)
            scores.append(min(actual_mins, planned_mins) / planned_mins)
        adherence_score = round((sum(scores) / len(scores)) * 100, 2)
    else:
        adherence_score = 0.0

    return {
        "date": today.isoformat(),
        "blocks": blocks_out,
        "sessions": sessions_out,
        "adherence_score": adherence_score,
    }


# ---------------------------------------------------------------------------
# Streaks
# ---------------------------------------------------------------------------

async def get_streaks(db) -> list:
    """
    For each activity, find the number of consecutive days (ending today
    or yesterday) that have at least one session.

    Returns a list of ``{activity_id, activity_name, color_hex, streak_days}``.
    """
    today = date.today()
    yesterday = today - timedelta(days=1)

    # Get all activities
    act_result = await db.execute(select(Activity))
    activities: list[Activity] = list(act_result.scalars().all())

    # For each activity, get distinct session dates ordered descending
    streaks = []
    for act in activities:
        stmt = (
            select(Session_.date)
            .where(Session_.activity_id == act.id)
            .distinct()
            .order_by(Session_.date.desc())
        )
        result = await db.execute(stmt)
        dates: list[date] = [row[0] for row in result.fetchall()]

        if not dates:
            streaks.append({
                "activity_id": act.id,
                "activity_name": act.name,
                "color_hex": act.color_hex,
                "streak_days": 0,
            })
            continue

        # Streak must end on today or yesterday
        most_recent = dates[0]
        if most_recent not in (today, yesterday):
            streaks.append({
                "activity_id": act.id,
                "activity_name": act.name,
                "color_hex": act.color_hex,
                "streak_days": 0,
            })
            continue

        # Walk backwards through sorted dates counting consecutive days
        streak = 1
        for i in range(1, len(dates)):
            expected = dates[i - 1] - timedelta(days=1)
            if dates[i] == expected:
                streak += 1
            else:
                break

        streaks.append({
            "activity_id": act.id,
            "activity_name": act.name,
            "color_hex": act.color_hex,
            "streak_days": streak,
        })

    return streaks
