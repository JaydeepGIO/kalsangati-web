"""CSV import service for Kalsangati.

Parses an uploaded CSV file (Toggl-like format) and creates Session_ rows.
Unknown labels are stored in the Label table for later mapping.
"""

from __future__ import annotations

import csv
import io
from datetime import date, datetime, time

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Activity, Label, Session_
from schemas import CSVImportResult


async def parse_and_import_csv(
    db: AsyncSession,
    file_content: str,
) -> CSVImportResult:
    """
    Parse CSV content and import sessions.

    Expected CSV columns (case-insensitive, flexible matching):
        - Activity / Label / Description  → raw label text
        - Date / Start date               → session date (YYYY-MM-DD)
        - Start time / From               → HH:MM or HH:MM:SS
        - End time / To                   → HH:MM or HH:MM:SS
        - Duration (minutes) / Duration   → integer minutes

    Returns a CSVImportResult with totals and error messages.
    """
    result = CSVImportResult()

    reader = csv.DictReader(io.StringIO(file_content))
    if reader.fieldnames is None:
        result.errors.append("CSV file is empty or has no header row.")
        return result

    # Normalise header names to lower-case for flexible matching
    field_map: dict[str, str] = {}
    for fn in reader.fieldnames:
        field_map[fn.strip().lower()] = fn

    # Column resolvers
    def _col(row: dict, *candidates: str) -> str | None:
        for c in candidates:
            key = field_map.get(c)
            if key and row.get(key):
                return row[key].strip()
        return None

    # Pre-load label → activity mapping
    label_result = await db.execute(select(Label))
    label_rows: list[Label] = list(label_result.scalars().all())
    label_map: dict[str, int | None] = {
        lbl.raw_label.lower(): lbl.activity_id for lbl in label_rows
    }

    # Pre-load activities by name
    act_result = await db.execute(select(Activity))
    activities: list[Activity] = list(act_result.scalars().all())
    act_name_map: dict[str, int] = {a.name.lower(): a.id for a in activities}

    rows = list(reader)
    result.total_rows = len(rows)

    for idx, row in enumerate(rows, start=2):  # row 1 is header
        try:
            raw_label = _col(
                row, "activity", "label", "description", "project", "task"
            )
            if not raw_label:
                result.errors.append(f"Row {idx}: missing activity/label column.")
                result.skipped += 1
                continue

            date_str = _col(row, "date", "start date", "start_date")
            start_str = _col(row, "start time", "start_time", "from")
            end_str = _col(row, "end time", "end_time", "to")
            dur_str = _col(
                row,
                "duration (minutes)",
                "duration_minutes",
                "duration (min)",
                "duration",
            )

            if not date_str:
                result.errors.append(f"Row {idx}: missing date.")
                result.skipped += 1
                continue

            # Parse date
            session_date = date.fromisoformat(date_str)

            # Parse times
            start_time = _parse_time(start_str) if start_str else time(0, 0)
            end_time = _parse_time(end_str) if end_str else time(23, 59)

            # Parse duration
            if dur_str:
                duration_minutes = int(float(dur_str))
            else:
                # Compute from start/end
                start_dt = datetime.combine(session_date, start_time)
                end_dt = datetime.combine(session_date, end_time)
                delta = end_dt - start_dt
                duration_minutes = max(int(delta.total_seconds() // 60), 0)

            if duration_minutes <= 0:
                result.errors.append(f"Row {idx}: duration is zero or negative.")
                result.skipped += 1
                continue

            # Resolve activity_id
            activity_id = _resolve_activity(
                raw_label, label_map, act_name_map
            )

            if activity_id is None:
                # Create a new label entry for later mapping
                existing = label_map.get(raw_label.lower())
                if existing is None and raw_label.lower() not in label_map:
                    new_label = Label(raw_label=raw_label, activity_id=None)
                    db.add(new_label)
                    label_map[raw_label.lower()] = None

                result.errors.append(
                    f"Row {idx}: unknown label '{raw_label}', session skipped."
                )
                result.skipped += 1
                continue

            session = Session_(
                activity_id=activity_id,
                label=raw_label,
                date=session_date,
                start_time=start_time,
                end_time=end_time,
                duration_minutes=duration_minutes,
                source="csv_import",
            )
            db.add(session)
            result.imported += 1

        except Exception as exc:
            result.errors.append(f"Row {idx}: {exc}")
            result.skipped += 1

    return result


def _parse_time(s: str) -> time:
    """Parse a time string in HH:MM or HH:MM:SS format."""
    parts = s.split(":")
    h = int(parts[0])
    m = int(parts[1]) if len(parts) > 1 else 0
    sec = int(parts[2]) if len(parts) > 2 else 0
    return time(h, m, sec)


def _resolve_activity(
    raw_label: str,
    label_map: dict[str, int | None],
    act_name_map: dict[str, int],
) -> int | None:
    """Try to resolve a raw label string to an activity_id."""
    lower = raw_label.lower()

    # 1. Check label mapping table
    if lower in label_map and label_map[lower] is not None:
        return label_map[lower]

    # 2. Check direct activity name match
    if lower in act_name_map:
        return act_name_map[lower]

    return None
