from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from core.settings import get_settings
from schemas.apps import AddAppRequest, AppListItem, AppsListResponse, UpdateAppRequest
from schemas.auth import AdminPrincipal
from schemas.exports import DeliveryMode, ExportBotResponse
from schemas.metrics import VotesTimeseriesPoint
from services.export import csv_bytes, download_response, send_document_to_admin
from services.formatters import to_iso
from services.metrics import load_votes_timeseries, parse_date
from services.openbudget import fetch_openbudget_payload, fetch_openbudget_titles, parse_app_id
from src.config import Settings
from src.db.models import Apps, Numbers


router = APIRouter(prefix="/api/admin", tags=["admin-apps"])


@router.get("/apps", response_model=AppsListResponse)
async def admin_apps(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> AppsListResponse:
    total = int((await session.execute(select(func.count(Apps.id)))).scalar_one())
    total_pages = max(1, (total + page_size - 1) // page_size)
    offset = (page - 1) * page_size

    apps = (await session.execute(select(Apps).order_by(Apps.id.desc()).offset(offset).limit(page_size))).scalars().all()
    titles = await fetch_openbudget_titles([app.application_id for app in apps])

    items = [
        AppListItem(
            id=int(app.id),
            application_id=app.application_id,
            bot_url=app.bot_url,
            is_active=bool(app.is_active),
            title=titles.get(app.application_id, app.application_id),
        )
        for app in apps
    ]

    return AppsListResponse(items=items, page=page, page_size=page_size, total=total, total_pages=total_pages)


@router.post("/apps", response_model=AppListItem)
async def add_app(
    body: AddAppRequest,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> AppListItem:
    application_id = parse_app_id(body.source)

    existing = await Apps.get_app_by_id(session, application_id)
    if existing:
        raise HTTPException(status_code=409, detail="Bu app allaqachon mavjud")

    payload = await fetch_openbudget_payload(application_id)
    public_id = payload.get("public_id")
    title = str(payload.get("quarter_title") or application_id).replace('"', "")

    bot_url = (
        f"https://t.me/{settings.bot.username}?start={public_id}"
        if public_id
        else f"https://openbudget.uz/boards/initiatives/initiative/52/{application_id}"
    )

    app_obj = await Apps.new_app(session, app_id=application_id, bot_url=bot_url)

    return AppListItem(
        id=int(app_obj.id),
        application_id=app_obj.application_id,
        bot_url=app_obj.bot_url,
        is_active=bool(app_obj.is_active),
        title=title,
    )


@router.patch("/apps/{application_id}", response_model=AppListItem)
async def patch_app(
    application_id: str,
    body: UpdateAppRequest,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> AppListItem:
    app_obj = await Apps.get_app_by_id(session, application_id)
    if not app_obj:
        raise HTTPException(status_code=404, detail="App topilmadi")

    await Apps.change_is_active(session, application_id, body.is_active)
    updated = await Apps.get_app_by_id(session, application_id)

    title = (await fetch_openbudget_titles([application_id])).get(application_id, application_id)
    return AppListItem(
        id=int(updated.id),
        application_id=updated.application_id,
        bot_url=updated.bot_url,
        is_active=bool(updated.is_active),
        title=title,
    )


@router.delete("/apps/{application_id}")
async def delete_app(
    application_id: str,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> dict[str, bool]:
    app_obj = await Apps.get_app_by_id(session, application_id)
    if not app_obj:
        raise HTTPException(status_code=404, detail="App topilmadi")

    await Apps.delete_app(session, application_id)
    return {"success": True}


@router.get("/apps/{application_id}/stats")
async def app_stats(
    application_id: str,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> dict[str, Any]:
    app_obj = await Apps.get_app_by_id(session, application_id)
    if not app_obj:
        raise HTTPException(status_code=404, detail="App topilmadi")

    stats = await Numbers.get_daily_vote_stats(session, application_id)
    return {"application_id": application_id, "stats": stats}


@router.get("/apps/{application_id}/timeseries", response_model=list[VotesTimeseriesPoint])
async def app_timeseries(
    application_id: str,
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    days: int = Query(default=14, ge=2, le=120),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> list[VotesTimeseriesPoint]:
    app_obj = await Apps.get_app_by_id(session, application_id)
    if not app_obj:
        raise HTTPException(status_code=404, detail="App topilmadi")

    today = date.today()
    if from_date is None and to_date is None:
        start = today - timedelta(days=days - 1)
        end = today
    elif from_date is None and to_date is not None:
        end = parse_date(to_date, "to")
        start = end - timedelta(days=days - 1)
    elif from_date is not None and to_date is None:
        start = parse_date(from_date, "from")
        end = start + timedelta(days=days - 1)
    else:
        start = parse_date(from_date or "", "from")
        end = parse_date(to_date or "", "to")

    if start > end:
        raise HTTPException(status_code=400, detail="from sanasi to sanasidan katta bo'lishi mumkin emas")

    rows = await load_votes_timeseries(session, start, end, app_id=application_id)
    return [VotesTimeseriesPoint(**row) for row in rows]


@router.get("/apps/stats/all")
async def all_apps_stats(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> dict[str, Any]:
    stats = await Numbers.get_all_apps_stats(session)
    return {"stats": stats}


@router.get("/apps/{application_id}/numbers/export", response_model=ExportBotResponse)
async def app_numbers_export(
    application_id: str,
    delivery: DeliveryMode = Query(default=DeliveryMode.download),
    session: AsyncSession = Depends(get_session),
    admin: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Any:
    app_obj = await Apps.get_app_by_id(session, application_id)
    if not app_obj:
        raise HTTPException(status_code=404, detail="App topilmadi")

    result = await Numbers.all_for_export(session, application_id)
    rows = list(result.scalars().all())
    if not rows:
        raise HTTPException(status_code=404, detail="Raqamlar topilmadi")

    payload_rows: list[dict[str, Any]] = []
    for index, row in enumerate(rows, start=1):
        payload_rows.append(
            {
                "No": index,
                "chat_id": int(row.chat_id),
                "number": int(row.number),
                "voted": bool(row.voted),
                "app_id": row.app_id,
                "referal": row.referal or "",
                "created_at": to_iso(row.created_at) or "",
                "updated_at": to_iso(row.updated_at) or "",
            }
        )

    fieldnames = ["No", "chat_id", "number", "voted", "app_id", "referal", "created_at", "updated_at"]
    data = csv_bytes(payload_rows, fieldnames)
    filename = f"numbers_{application_id}.csv"

    if delivery == DeliveryMode.download:
        return download_response(data, filename, "text/csv; charset=utf-8")

    await send_document_to_admin(
        settings=settings,
        chat_id=admin.user_id,
        filename=filename,
        data=data,
        caption=f"App {application_id} uchun numbers export",
    )
    return ExportBotResponse(success=True, detail="Fayl bot orqali yuborildi")
