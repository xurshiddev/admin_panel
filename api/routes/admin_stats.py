from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from schemas.auth import AdminPrincipal, AuthUser
from schemas.panel import PanelSnapshot
from schemas.stats import StatsOverviewResponse
from src.db.models import Panel, User


router = APIRouter(prefix="/api/admin", tags=["admin-stats"])


@router.get("/me", response_model=AuthUser)
async def admin_me(admin: AdminPrincipal = Depends(require_admin)) -> AuthUser:
    return AuthUser(user_id=admin.user_id, first_name=admin.first_name, username=admin.username)


@router.get("/stats/overview", response_model=StatsOverviewResponse)
async def stats_overview(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> StatsOverviewResponse:
    users_count = await User.count(session)
    users_today_count = await User.today_count(session)
    panel = await Panel.get_panel(session)

    return StatsOverviewResponse(
        users_count=users_count,
        users_today_count=users_today_count,
        panel=PanelSnapshot(
            money=int(panel.money),
            referall_money=int(panel.referall_money),
            minimal_withdraw=int(panel.minimal_withdraw),
            bot_status=bool(panel.bot_status),
        ),
    )
