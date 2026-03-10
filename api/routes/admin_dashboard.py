from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from schemas.alerts import AlertsResponse
from schemas.auth import AdminPrincipal
from schemas.dashboard import DashboardV2Response
from services.dashboard import build_alerts_snapshot, build_dashboard_v2


router = APIRouter(prefix="/api/admin", tags=["admin-dashboard"])


@router.get("/dashboard/v2", response_model=DashboardV2Response)
async def dashboard_v2(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> DashboardV2Response:
    return await build_dashboard_v2(session)


@router.get("/alerts", response_model=AlertsResponse)
async def dashboard_alerts(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> AlertsResponse:
    return AlertsResponse(items=await build_alerts_snapshot(session))
