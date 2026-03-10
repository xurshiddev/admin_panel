from __future__ import annotations

from datetime import date, datetime, timedelta

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.constants import (
    INACTIVE_APPS_HIGH_THRESHOLD,
    PAYOUT_SPIKE_THRESHOLD,
    PENDING_RATIO_HIGH_THRESHOLD,
    VOTE_DROP_DAY_OVER_DAY_THRESHOLD,
)
from schemas.alerts import AlertItem
from schemas.dashboard import DashboardTrends, DashboardV2Response, FinanceSnapshot, MahallaTopItem, PayoutTimeseriesPoint
from schemas.metrics import ActivityItem, MetricsOverviewResponse, UsersTimeseriesPoint, VoteSnapshot, VotesTimeseriesPoint
from schemas.panel import PanelSnapshot
from services.metrics import load_payouts_timeseries, load_users_timeseries, load_votes_timeseries
from services.openbudget import fetch_openbudget_titles
from src.db.models import Apps, DeletedNumbers, Numbers, Panel, User, Withdraws


async def build_overview_snapshot(session: AsyncSession) -> tuple[MetricsOverviewResponse, Panel]:
    users_count = await User.count(session)
    users_today_count = await User.today_count(session)

    apps_total = int((await session.execute(select(func.count(Apps.id)))).scalar_one())
    apps_active = int((await session.execute(select(func.count(Apps.id)).where(Apps.is_active.is_(True)))).scalar_one())
    apps_inactive = max(0, apps_total - apps_active)

    panel = await Panel.get_panel(session)
    votes_stats = await Numbers.get_all_apps_stats(session)

    today = votes_stats.get("today", {})
    yesterday = votes_stats.get("yesterday", {})

    overview = MetricsOverviewResponse(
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
            total=int(votes_stats.get("total", 0)),
            voted=int(votes_stats.get("total_voted", 0)),
            pending=int(votes_stats.get("total_not_voted", 0)),
            deleted=int(votes_stats.get("deleted_count", 0)),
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
    return overview, panel


def build_alerts(overview: MetricsOverviewResponse, finance: FinanceSnapshot) -> list[AlertItem]:
    alerts: list[AlertItem] = []

    pending_ratio = (overview.votes.pending / overview.votes.total) if overview.votes.total > 0 else 0.0
    if pending_ratio > PENDING_RATIO_HIGH_THRESHOLD:
        alerts.append(
            AlertItem(
                code="pending_ratio_high",
                severity="warning",
                title="Pending ulushi yuqori",
                description=f"Pending ulushi {pending_ratio:.1%}. Tekshiruv oqimini tezlashtiring.",
                value=round(pending_ratio, 4),
            )
        )

    if overview.yesterday.total > 0 and overview.today.total < overview.yesterday.total * VOTE_DROP_DAY_OVER_DAY_THRESHOLD:
        drop_ratio = overview.today.total / overview.yesterday.total
        alerts.append(
            AlertItem(
                code="vote_drop_day_over_day",
                severity="warning",
                title="Kunlik ovozlar pasaygan",
                description="Bugungi total kechagiga nisbatan sezilarli past.",
                value=round(drop_ratio, 4),
            )
        )

    inactive_ratio = (overview.apps_inactive / overview.apps_total) if overview.apps_total > 0 else 0.0
    if inactive_ratio > INACTIVE_APPS_HIGH_THRESHOLD:
        alerts.append(
            AlertItem(
                code="inactive_apps_high",
                severity="warning",
                title="Nofaol mahallalar ulushi yuqori",
                description=f"Nofaol mahallalar ulushi {inactive_ratio:.1%}.",
                value=round(inactive_ratio, 4),
            )
        )

    if finance.avg_withdraw_7d > 0 and finance.paid_today > finance.avg_withdraw_7d * PAYOUT_SPIKE_THRESHOLD:
        spike_ratio = finance.paid_today / finance.avg_withdraw_7d
        alerts.append(
            AlertItem(
                code="payout_spike",
                severity="critical",
                title="To'lovlarda keskin oshish",
                description="Bugungi payout odatiy 7 kunlik o'rtachadan yuqori.",
                value=round(spike_ratio, 4),
            )
        )

    return alerts


async def load_recent_activity(session: AsyncSession, limit: int = 12) -> list[ActivityItem]:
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
    return [item for _, item in events[:limit]]


async def build_dashboard_v2(session: AsyncSession) -> DashboardV2Response:
    overview, panel = await build_overview_snapshot(session)

    today = date.today()
    start_14d = today - timedelta(days=13)
    start_30d = today - timedelta(days=29)
    start_7d = today - timedelta(days=6)

    paid_total_30d = int(
        (await session.execute(select(func.coalesce(func.sum(Withdraws.money), 0)).where(Withdraws.created_at >= start_30d))).scalar_one()
    )
    paid_today = int(
        (await session.execute(select(func.coalesce(func.sum(Withdraws.money), 0)).where(func.date(Withdraws.created_at) == today))).scalar_one()
    )
    avg_withdraw_7d = float(
        (await session.execute(select(func.coalesce(func.avg(Withdraws.money), 0)).where(Withdraws.created_at >= start_7d))).scalar_one()
    )

    finance = FinanceSnapshot(
        paid_total_30d=paid_total_30d,
        paid_today=paid_today,
        avg_withdraw_7d=round(avg_withdraw_7d, 2),
        pending_liability_estimate=int(overview.votes.pending * int(panel.money)),
    )

    votes_14d = [VotesTimeseriesPoint(**row) for row in await load_votes_timeseries(session, start_14d, today)]
    users_14d = [UsersTimeseriesPoint(**row) for row in await load_users_timeseries(session, start_14d, today)]
    payouts_14d = [PayoutTimeseriesPoint(**row) for row in await load_payouts_timeseries(session, start_14d, today)]

    apps = (await session.execute(select(Apps).order_by(Apps.id.desc()).limit(50))).scalars().all()
    titles = await fetch_openbudget_titles([app.application_id for app in apps])

    mahallalar_rows: list[MahallaTopItem] = []
    for app in apps:
        stats = await Numbers.get_daily_vote_stats(session, app.application_id)
        today_stats = stats.get("today", {})
        mahallalar_rows.append(
            MahallaTopItem(
                application_id=app.application_id,
                title=titles.get(app.application_id, app.application_id),
                is_active=bool(app.is_active),
                total=int(stats.get("total", 0)),
                voted=int(stats.get("total_voted", 0)),
                pending=int(stats.get("total_not_voted", 0)),
                deleted=int(stats.get("deleted_count", 0)),
                today_total=int(today_stats.get("total", 0)),
            )
        )

    mahallalar_rows.sort(key=lambda row: row.total, reverse=True)
    alerts = build_alerts(overview, finance)
    activity = await load_recent_activity(session, limit=12)

    return DashboardV2Response(
        overview=overview,
        finance=finance,
        trends=DashboardTrends(votes_14d=votes_14d, users_14d=users_14d, payouts_14d=payouts_14d),
        mahallalar_top=mahallalar_rows[:12],
        alerts=alerts,
        activity=activity,
    )


async def build_alerts_snapshot(session: AsyncSession) -> list[AlertItem]:
    overview, panel = await build_overview_snapshot(session)

    today = date.today()
    start_30d = today - timedelta(days=29)
    start_7d = today - timedelta(days=6)

    paid_total_30d = int(
        (await session.execute(select(func.coalesce(func.sum(Withdraws.money), 0)).where(Withdraws.created_at >= start_30d))).scalar_one()
    )
    paid_today = int(
        (await session.execute(select(func.coalesce(func.sum(Withdraws.money), 0)).where(func.date(Withdraws.created_at) == today))).scalar_one()
    )
    avg_withdraw_7d = float(
        (await session.execute(select(func.coalesce(func.avg(Withdraws.money), 0)).where(Withdraws.created_at >= start_7d))).scalar_one()
    )

    finance = FinanceSnapshot(
        paid_total_30d=paid_total_30d,
        paid_today=paid_today,
        avg_withdraw_7d=round(avg_withdraw_7d, 2),
        pending_liability_estimate=int(overview.votes.pending * int(panel.money)),
    )
    return build_alerts(overview, finance)
