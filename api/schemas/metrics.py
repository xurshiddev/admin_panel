from pydantic import BaseModel

from schemas.panel import PanelSnapshot


class VoteSnapshot(BaseModel):
    total: int
    voted: int
    pending: int
    deleted: int


class VotesTimeseriesPoint(BaseModel):
    date: str
    total: int
    voted: int
    pending: int
    deleted: int


class UsersTimeseriesPoint(BaseModel):
    date: str
    users: int


class MetricsOverviewResponse(BaseModel):
    users_count: int
    users_today_count: int
    apps_total: int
    apps_active: int
    apps_inactive: int
    panel: PanelSnapshot
    votes: VoteSnapshot
    today: VoteSnapshot
    yesterday: VoteSnapshot


class ActivityItem(BaseModel):
    type: str
    title: str
    subtitle: str
    created_at: str | None = None


class ActivityRecentResponse(BaseModel):
    items: list[ActivityItem]
