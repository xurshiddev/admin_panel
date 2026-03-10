from __future__ import annotations

from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from schemas.auth import AdminPrincipal
from schemas.metrics import (
    ActivityItem,
    ActivityRecentResponse,
    MetricsOverviewResponse,
    UsersTimeseriesPoint,
    VoteSnapshot,
    VotesTimeseriesPoint,
)
from schemas.panel import PanelSnapshot
from services.metrics import load_votes_timeseries, parse_date
from src.db.models import Apps, DeletedNumbers, Numbers, Panel, User


router = APIRouter(prefix="/api/admin", tags=["admin-metrics"])


def _resolve_date_range(
    from_raw: str | None,
    to_raw: str | None,
    days: int,
) -> tuple[date, date]:
    today = date.today()

    if from_raw is None and to_raw is None:
        end = today
        start = end - timedelta(days=days - 1)
        return start, end

    if from_raw is None and to_raw is not None:
        end = parse_date(to_raw, "to")
        start = end - timedelta(days=days - 1)
        return start, end

    if from_raw is not None and to_raw is None:
        start = parse_date(from_raw, "from")
        end = start + timedelta(days=days - 1)
        return start, end

    start = parse_date(from_raw or "", "from")
    end = parse_date(to_raw or "", "to")
    if start > end:
        raise HTTPException(status_code=400, detail="from sanasi to sanasidan katta bo'lishi mumkin emas")
    return start, end


@router.get("/metrics/overview", response_model=MetricsOverviewResponse)
async def metrics_overview(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> MetricsOverviewResponse:
    users_count = await User.count(session)
    users_today_count = await User.today_count(session)

    apps_total = int((await session.execute(select(func.count(Apps.id)))).scalar_one())
    apps_active = int((await session.execute(select(func.count(Apps.id)).where(Apps.is_active.is_(True)))).scalar_one())
    apps_inactive = max(0, apps_total - apps_active)

    panel = await Panel.get_panel(session)
    votes_stats = await Numbers.get_all_apps_stats(session)

    total = int(votes_stats.get("total", 0))
    total_voted = int(votes_stats.get("total_voted", 0))
    total_pending = int(votes_stats.get("total_not_voted", 0))
    total_deleted = int(votes_stats.get("deleted_count", 0))

    today = votes_stats.get("today", {})
    yesterday = votes_stats.get("yesterday", {})

    return MetricsOverviewResponse(
        users_count=users_count,
        users_today_count=users_today_count,
        apps_total=apps_total,
        apps_active=apps_active,
        apps_inactive=apps_inactive,
        panel=PanelSnapshot(
            money=int(panel.money),
            referall_money=int(panel.referall_money),
            minimal_withdraw=int(panel.minimal_withdraw),
            bot_status=bool(panel.bot_status),
        ),
        votes=VoteSnapshot(
            total=total,
            voted=total_voted,
            pending=total_pending,
            deleted=total_deleted,
        ),
        today=VoteSnapshot(
            total=int(today.get("total", 0)),
            voted=int(today.get("voted", 0)),
            pending=int(today.get("not_voted", 0)),
            deleted=int(today.get("deleted", 0)),
        ),
        yesterday=VoteSnapshot(
            total=int(yesterday.get("total", 0)),
            voted=int(yesterday.get("voted", 0)),
            pending=int(yesterday.get("not_voted", 0)),
            deleted=int(yesterday.get("deleted", 0)),
        ),
    )


@router.get("/metrics/votes", response_model=list[VotesTimeseriesPoint])
async def metrics_votes(
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    days: int = Query(default=14, ge=2, le=120),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> list[VotesTimeseriesPoint]:
    start, end = _resolve_date_range(from_date, to_date, days)
    rows = await load_votes_timeseries(session, start, end)
    return [VotesTimeseriesPoint(**row) for row in rows]


@router.get("/metrics/users", response_model=list[UsersTimeseriesPoint])
async def metrics_users(
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    days: int = Query(default=14, ge=2, le=120),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> list[UsersTimeseriesPoint]:
    start, end = _resolve_date_range(from_date, to_date, days)

    stmt = (
        select(
            func.date(User.created_at).label("day"),
            func.count(User.id).label("users"),
        )
        .where(
            func.date(User.created_at) >= start,
            func.date(User.created_at) <= end,
        )
        .group_by(func.date(User.created_at))
    )
    rows = (await session.execute(stmt)).all()
    rows_map: dict[str, int] = {}
    for row in rows:
        key = row.day.isoformat() if hasattr(row.day, "isoformat") else str(row.day)
        rows_map[key] = int(row.users or 0)

    points: list[UsersTimeseriesPoint] = []
    cursor = start
    while cursor <= end:
        key = cursor.isoformat()
        points.append(UsersTimeseriesPoint(date=key, users=rows_map.get(key, 0)))
        cursor += timedelta(days=1)

    return points


@router.get("/activity/recent", response_model=ActivityRecentResponse)
async def activity_recent(
    limit: int = Query(default=20, ge=5, le=100),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> ActivityRecentResponse:
    users = (await session.execute(select(User).order_by(desc(User.created_at)).limit(limit))).scalars().all()
    numbers = (await session.execute(select(Numbers).order_by(desc(Numbers.created_at)).limit(limit))).scalars().all()
    deleted = (await session.execute(select(DeletedNumbers).order_by(desc(DeletedNumbers.created_at)).limit(limit))).scalars().all()

    events: list[tuple[datetime, ActivityItem]] = []

    for user in users:
        created = user.created_at or datetime.min
        title = f"Yangi user: @{user.username}" if user.username else f"Yangi user ID: {user.id}"
        subtitle = f"Balance: {int(user.balance)} | Referals: {int(user.referalls_count)}"
        events.append(
            (
                created,
                ActivityItem(
                    type="user",
                    title=title,
                    subtitle=subtitle,
                    created_at=user.created_at.isoformat() if user.created_at else None,
                ),
            )
        )

    for number in numbers:
        created = number.created_at or datetime.min
        tail = str(number.number)[-4:]
        status = "voted" if number.voted else "pending"
        subtitle = f"App: {number.app_id or '-'} | status: {status}"
        events.append(
            (
                created,
                ActivityItem(
                    type="vote",
                    title=f"Raqam qabul qilindi: ***{tail}",
                    subtitle=subtitle,
                    created_at=number.created_at.isoformat() if number.created_at else None,
                ),
            )
        )

    for row in deleted:
        created = row.created_at or datetime.min
        tail = str(row.number)[-4:]
        subtitle = f"App: {row.app_id or '-'} | reason: {row.reason or '-'}"
        events.append(
            (
                created,
                ActivityItem(
                    type="deleted",
                    title=f"Deleted number: ***{tail}",
                    subtitle=subtitle,
                    created_at=row.created_at.isoformat() if row.created_at else None,
                ),
            )
        )

    events.sort(key=lambda item: item[0], reverse=True)
    items = [item for _, item in events[:limit]]
    return ActivityRecentResponse(items=items)
