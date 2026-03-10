from datetime import datetime, time, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from core.settings import get_settings
from schemas.auth import AdminPrincipal
from schemas.exports import DeliveryMode, ExportBotResponse
from schemas.withdraws import WithdrawListItem, WithdrawStatsResponse, WithdrawsListResponse
from services.export import csv_bytes, download_response, send_document_to_admin
from services.formatters import to_iso
from services.metrics import parse_date
from src.config import Settings
from src.db.models import User, Withdraws


router = APIRouter(prefix="/api/admin", tags=["admin-withdraws"])


def _withdraw_filters(from_date: str | None, to_date: str | None, user_id: int | None) -> list[Any]:
    filters: list[Any] = []

    if from_date:
        start_date = parse_date(from_date, "from")
        start_dt = datetime.combine(start_date, time.min)
        filters.append(Withdraws.created_at >= start_dt)

    if to_date:
        end_date = parse_date(to_date, "to")
        end_dt = datetime.combine(end_date + timedelta(days=1), time.min)
        filters.append(Withdraws.created_at < end_dt)

    if user_id is not None:
        filters.append(Withdraws.user_id == user_id)

    return filters


@router.get("/withdraws", response_model=WithdrawsListResponse)
async def list_withdraws(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    user_id: int | None = Query(default=None, ge=1),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> WithdrawsListResponse:
    filters = _withdraw_filters(from_date, to_date, user_id)

    stmt = select(Withdraws, User.username).outerjoin(User, User.id == Withdraws.user_id)
    count_stmt = select(func.count(Withdraws.id))

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = int((await session.execute(count_stmt)).scalar_one())
    total_pages = max(1, (total + page_size - 1) // page_size)
    offset = (page - 1) * page_size

    rows = (await session.execute(stmt.order_by(desc(Withdraws.created_at)).offset(offset).limit(page_size))).all()
    items = [
        WithdrawListItem(
            id=int(withdraw.id),
            user_id=int(withdraw.user_id),
            username=username,
            money=int(withdraw.money),
            number=str(withdraw.number),
            created_at=to_iso(withdraw.created_at),
        )
        for withdraw, username in rows
    ]

    return WithdrawsListResponse(items=items, page=page, page_size=page_size, total=total, total_pages=total_pages)


@router.get("/withdraws/stats", response_model=WithdrawStatsResponse)
async def withdraws_stats(
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    user_id: int | None = Query(default=None, ge=1),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> WithdrawStatsResponse:
    filters = _withdraw_filters(from_date, to_date, user_id)
    stmt = select(
        func.count(Withdraws.id),
        func.coalesce(func.sum(Withdraws.money), 0),
        func.coalesce(func.avg(Withdraws.money), 0),
        func.count(distinct(Withdraws.user_id)),
    )
    if filters:
        stmt = stmt.where(*filters)

    count_raw, sum_raw, avg_raw, unique_users_raw = (await session.execute(stmt)).one()
    return WithdrawStatsResponse(
        count=int(count_raw or 0),
        sum=int(sum_raw or 0),
        avg=round(float(avg_raw or 0), 2),
        unique_users=int(unique_users_raw or 0),
    )


@router.get("/withdraws/export", response_model=ExportBotResponse)
async def withdraws_export(
    delivery: DeliveryMode = Query(default=DeliveryMode.download),
    format: str = Query(default="csv"),
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    user_id: int | None = Query(default=None, ge=1),
    session: AsyncSession = Depends(get_session),
    admin: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Any:
    if format.lower() != "csv":
        raise HTTPException(status_code=400, detail="Faqat csv format qo'llab-quvvatlanadi")

    filters = _withdraw_filters(from_date, to_date, user_id)
    stmt = select(Withdraws, User.username).outerjoin(User, User.id == Withdraws.user_id)
    if filters:
        stmt = stmt.where(*filters)

    rows = (await session.execute(stmt.order_by(desc(Withdraws.created_at)))).all()
    if not rows:
        raise HTTPException(status_code=404, detail="Withdrawlar topilmadi")

    payload_rows: list[dict[str, Any]] = []
    for index, (withdraw, username) in enumerate(rows, start=1):
        payload_rows.append(
            {
                "No": index,
                "id": int(withdraw.id),
                "user_id": int(withdraw.user_id),
                "username": username or "",
                "money": int(withdraw.money),
                "number": str(withdraw.number),
                "created_at": to_iso(withdraw.created_at) or "",
            }
        )

    fieldnames = ["No", "id", "user_id", "username", "money", "number", "created_at"]
    data = csv_bytes(payload_rows, fieldnames)
    filename = "withdraws.csv"

    if delivery == DeliveryMode.download:
        return download_response(data, filename, "text/csv; charset=utf-8")

    await send_document_to_admin(
        settings=settings,
        chat_id=admin.user_id,
        filename=filename,
        data=data,
        caption="Withdraws export tayyor",
    )
    return ExportBotResponse(success=True, detail="Fayl bot orqali yuborildi")

