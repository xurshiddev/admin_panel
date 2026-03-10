from pydantic import BaseModel

from schemas.alerts import AlertItem
from schemas.metrics import ActivityItem, MetricsOverviewResponse, UsersTimeseriesPoint, VotesTimeseriesPoint


class FinanceSnapshot(BaseModel):
    paid_total_30d: int
    paid_today: int
    avg_withdraw_7d: float
    pending_liability_estimate: int


class PayoutTimeseriesPoint(BaseModel):
    date: str
    count: int
    sum: int


class DashboardTrends(BaseModel):
    votes_14d: list[VotesTimeseriesPoint]
    users_14d: list[UsersTimeseriesPoint]
    payouts_14d: list[PayoutTimeseriesPoint]


class MahallaTopItem(BaseModel):
    application_id: str
    title: str
    is_active: bool
    total: int
    voted: int
    pending: int
    deleted: int
    today_total: int


class DashboardV2Response(BaseModel):
    overview: MetricsOverviewResponse
    finance: FinanceSnapshot
    trends: DashboardTrends
    mahallalar_top: list[MahallaTopItem]
    alerts: list[AlertItem]
    activity: list[ActivityItem]

