from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from schemas.auth import AdminPrincipal
from schemas.panel import PanelSnapshot, PanelUpdateRequest
from src.db.models import Panel


router = APIRouter(prefix="/api/admin", tags=["admin-panel"])


@router.get("/panel", response_model=PanelSnapshot)
async def get_panel(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> PanelSnapshot:
    panel = await Panel.get_panel(session)
    return PanelSnapshot(
        money=int(panel.money),
        referall_money=int(panel.referall_money),
        minimal_withdraw=int(panel.minimal_withdraw),
        bot_status=bool(panel.bot_status),
    )


@router.patch("/panel", response_model=PanelSnapshot)
async def patch_panel(
    body: PanelUpdateRequest,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> PanelSnapshot:
    update_data: dict[str, Any] = {}
    if body.money is not None:
        update_data["money"] = int(body.money)
    if body.referall_money is not None:
        update_data["referall_money"] = int(body.referall_money)
    if body.minimal_withdraw is not None:
        update_data["minimal_withdraw"] = int(body.minimal_withdraw)
    if body.bot_status is not None:
        update_data["bot_status"] = bool(body.bot_status)

    panel = await Panel.change_panel(session, **update_data)
    return PanelSnapshot(
        money=int(panel.money),
        referall_money=int(panel.referall_money),
        minimal_withdraw=int(panel.minimal_withdraw),
        bot_status=bool(panel.bot_status),
    )
