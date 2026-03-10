from __future__ import annotations

from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.db.models import DeletedNumbers, Numbers, User, Withdraws


def parse_date(value: str, field_name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"{field_name} formati noto'g'ri. YYYY-MM-DD bo'lishi kerak") from exc


async def load_votes_timeseries(
    session: AsyncSession,
    from_date: date,
    to_date: date,
    app_id: str | None = None,
) -> list[dict[str, int | str]]:
    number_filters = [
        func.date(Numbers.created_at) >= from_date,
        func.date(Numbers.created_at) <= to_date,
    ]
    deleted_filters = [
        func.date(DeletedNumbers.created_at) >= from_date,
        func.date(DeletedNumbers.created_at) <= to_date,
    ]

    if app_id:
        number_filters.append(Numbers.app_id == app_id)
        deleted_filters.append(DeletedNumbers.app_id == app_id)

    numbers_stmt = (
        select(
            func.date(Numbers.created_at).label("day"),
            func.count(Numbers.id).label("total"),
            func.sum(case((Numbers.voted.is_(True), 1), else_=0)).label("voted"),
            func.sum(case((Numbers.voted.is_(False), 1), else_=0)).label("pending"),
        )
        .where(*number_filters)
        .group_by(func.date(Numbers.created_at))
    )
    deleted_stmt = (
        select(
            func.date(DeletedNumbers.created_at).label("day"),
            func.count(DeletedNumbers.id).label("deleted"),
        )
        .where(*deleted_filters)
        .group_by(func.date(DeletedNumbers.created_at))
    )

    numbers_rows = (await session.execute(numbers_stmt)).all()
    deleted_rows = (await session.execute(deleted_stmt)).all()

    numbers_map: dict[str, dict[str, int]] = {}
    for row in numbers_rows:
        day = row.day.isoformat() if hasattr(row.day, "isoformat") else str(row.day)
        numbers_map[day] = {
            "total": int(row.total or 0),
            "voted": int(row.voted or 0),
            "pending": int(row.pending or 0),
        }

    deleted_map: dict[str, int] = {}
    for row in deleted_rows:
        day = row.day.isoformat() if hasattr(row.day, "isoformat") else str(row.day)
        deleted_map[day] = int(row.deleted or 0)

    points: list[dict[str, int | str]] = []
    cursor = from_date
    while cursor <= to_date:
        day = cursor.isoformat()
        num = numbers_map.get(day, {"total": 0, "voted": 0, "pending": 0})
        deleted = deleted_map.get(day, 0)

        points.append(
            {
                "date": day,
                "total": int(num["total"]) + deleted,
                "voted": int(num["voted"]),
                "pending": int(num["pending"]),
                "deleted": deleted,
            }
        )
        cursor += timedelta(days=1)

    return points


async def load_users_timeseries(
    session: AsyncSession,
    from_date: date,
    to_date: date,
) -> list[dict[str, int | str]]:
    stmt = (
        select(
            func.date(User.created_at).label("day"),
            func.count(User.id).label("users"),
        )
        .where(
            func.date(User.created_at) >= from_date,
            func.date(User.created_at) <= to_date,
        )
        .group_by(func.date(User.created_at))
    )
    rows = (await session.execute(stmt)).all()
    rows_map: dict[str, int] = {}
    for row in rows:
        key = row.day.isoformat() if hasattr(row.day, "isoformat") else str(row.day)
        rows_map[key] = int(row.users or 0)

    points: list[dict[str, int | str]] = []
    cursor = from_date
    while cursor <= to_date:
        key = cursor.isoformat()
        points.append({"date": key, "users": rows_map.get(key, 0)})
        cursor += timedelta(days=1)

    return points


async def load_payouts_timeseries(
    session: AsyncSession,
    from_date: date,
    to_date: date,
) -> list[dict[str, int | str]]:
    stmt = (
        select(
            func.date(Withdraws.created_at).label("day"),
            func.count(Withdraws.id).label("count"),
            func.coalesce(func.sum(Withdraws.money), 0).label("sum"),
        )
        .where(
            func.date(Withdraws.created_at) >= from_date,
            func.date(Withdraws.created_at) <= to_date,
        )
        .group_by(func.date(Withdraws.created_at))
    )
    rows = (await session.execute(stmt)).all()
    rows_map: dict[str, dict[str, int]] = {}
    for row in rows:
        key = row.day.isoformat() if hasattr(row.day, "isoformat") else str(row.day)
        rows_map[key] = {
            "count": int(row.count or 0),
            "sum": int(row.sum or 0),
        }

    points: list[dict[str, int | str]] = []
    cursor = from_date
    while cursor <= to_date:
        key = cursor.isoformat()
        payout = rows_map.get(key, {"count": 0, "sum": 0})
        points.append(
            {
                "date": key,
                "count": int(payout["count"]),
                "sum": int(payout["sum"]),
            }
        )
        cursor += timedelta(days=1)

    return points
