from pydantic import BaseModel

from schemas.panel import PanelSnapshot


class StatsOverviewResponse(BaseModel):
    users_count: int
    users_today_count: int
    panel: PanelSnapshot
