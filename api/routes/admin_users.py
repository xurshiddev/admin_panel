from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import String, cast, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from core.settings import get_settings
from schemas.auth import AdminPrincipal
from schemas.exports import DeliveryMode, ExportBotResponse, ExportFormat
from schemas.users import (
    UserActivityResponse,
    UserListItem,
    UserNumberActivityItem,
    UserUpdateRequest,
    UserWithdrawActivityItem,
    UsersListResponse,
)
from services.export import csv_bytes, download_response, send_document_to_admin, text_bytes
from services.formatters import to_iso
from src.config import Settings
from src.db.models import Numbers, User, Withdraws


router = APIRouter(prefix="/api/admin", tags=["admin-users"])


@router.get("/users", response_model=UsersListResponse)
async def admin_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    search: str = Query(default=""),
    is_active: bool | None = Query(default=None),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> UsersListResponse:
    stmt = select(User)
    count_stmt = select(func.count(User.id))

    if search:
        predicates = [User.username.ilike(f"%{search}%"), User.referal_by.ilike(f"%{search}%")]
        if search.isdigit():
            predicates.append(User.id == int(search))
            predicates.append(cast(User.id, String).ilike(f"%{search}%"))

        condition = or_(*predicates)
        stmt = stmt.where(condition)
        count_stmt = count_stmt.where(condition)

    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)
        count_stmt = count_stmt.where(User.is_active == is_active)

    total = int((await session.execute(count_stmt)).scalar_one())
    total_pages = max(1, (total + page_size - 1) // page_size)
    offset = (page - 1) * page_size

    rows = (await session.execute(stmt.order_by(User.created_at.desc()).offset(offset).limit(page_size))).scalars().all()

    items = [
        UserListItem(
            id=int(row.id),
            username=row.username,
            balance=int(row.balance),
            referalls_count=int(row.referalls_count),
            is_active=bool(row.is_active),
            referal_by=row.referal_by,
            referrer_id=row.referrer_id,
            created_at=to_iso(row.created_at),
            updated_at=to_iso(row.updated_at),
        )
        for row in rows
    ]

    return UsersListResponse(items=items, page=page, page_size=page_size, total=total, total_pages=total_pages)


@router.get("/users/export", response_model=ExportBotResponse)
async def admin_users_export(
    format: ExportFormat = Query(default=ExportFormat.csv),
    delivery: DeliveryMode = Query(default=DeliveryMode.download),
    session: AsyncSession = Depends(get_session),
    admin: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> Any:
    users = await User.all(session)
    if not users:
        raise HTTPException(status_code=404, detail="Users topilmadi")

    if format == ExportFormat.txt:
        data = text_bytes([str(user.id) for user in users])
        filename = "users.txt"
        media_type = "text/plain; charset=utf-8"
    else:
        rows: list[dict[str, Any]] = []
        for index, user in enumerate(users, start=1):
            rows.append(
                {
                    "No": index,
                    "id": int(user.id),
                    "username": user.username or "",
                    "balance": int(user.balance),
                    "referalls_count": int(user.referalls_count),
                    "is_active": bool(user.is_active),
                    "referal_by": user.referal_by or "",
                    "referrer_id": user.referrer_id or "",
                    "created_at": to_iso(user.created_at) or "",
                    "updated_at": to_iso(user.updated_at) or "",
                }
            )

        fieldnames = [
            "No",
            "id",
            "username",
            "balance",
            "referalls_count",
            "is_active",
            "referal_by",
            "referrer_id",
            "created_at",
            "updated_at",
        ]
        data = csv_bytes(rows, fieldnames)
        filename = "users.csv"
        media_type = "text/csv; charset=utf-8"

    if delivery == DeliveryMode.download:
        return download_response(data, filename, media_type)

    await send_document_to_admin(
        settings=settings,
        chat_id=admin.user_id,
        filename=filename,
        data=data,
        caption="Users export tayyor",
    )
    return ExportBotResponse(success=True, detail="Fayl bot orqali yuborildi")


@router.patch("/users/{user_id}", response_model=UserListItem)
async def patch_user(
    user_id: int,
    body: UserUpdateRequest,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> UserListItem:
    user = await User.get_or_none(session, id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User topilmadi")

    if body.is_active is not None:
        user.is_active = body.is_active

    if body.balance_set is not None:
        user.balance = body.balance_set
    elif body.balance_delta is not None:
        next_balance = int(user.balance) + int(body.balance_delta)
        if next_balance < 0:
            raise HTTPException(status_code=400, detail="Balance manfiy bo'lishi mumkin emas")
        user.balance = next_balance

    if int(user.balance) < 0:
        raise HTTPException(status_code=400, detail="Balance manfiy bo'lishi mumkin emas")

    await session.commit()
    await session.refresh(user)

    return UserListItem(
        id=int(user.id),
        username=user.username,
        balance=int(user.balance),
        referalls_count=int(user.referalls_count),
        is_active=bool(user.is_active),
        referal_by=user.referal_by,
        referrer_id=user.referrer_id,
        created_at=to_iso(user.created_at),
        updated_at=to_iso(user.updated_at),
    )


@router.get("/users/{user_id}/activity", response_model=UserActivityResponse)
async def user_activity(
    user_id: int,
    limit: int = Query(default=20, ge=1, le=100),
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> UserActivityResponse:
    user = await User.get_or_none(session, id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User topilmadi")

    numbers = (
        await session.execute(select(Numbers).where(Numbers.chat_id == user_id).order_by(desc(Numbers.created_at)).limit(limit))
    ).scalars().all()
    withdraws = (
        await session.execute(select(Withdraws).where(Withdraws.user_id == user_id).order_by(desc(Withdraws.created_at)).limit(limit))
    ).scalars().all()

    return UserActivityResponse(
        user=UserListItem(
            id=int(user.id),
            username=user.username,
            balance=int(user.balance),
            referalls_count=int(user.referalls_count),
            is_active=bool(user.is_active),
            referal_by=user.referal_by,
            referrer_id=user.referrer_id,
            created_at=to_iso(user.created_at),
            updated_at=to_iso(user.updated_at),
        ),
        numbers=[
            UserNumberActivityItem(
                id=int(row.id),
                number=int(row.number),
                app_id=row.app_id,
                voted=bool(row.voted),
                referal=row.referal,
                created_at=to_iso(row.created_at),
            )
            for row in numbers
        ],
        withdraws=[
            UserWithdrawActivityItem(
                id=int(row.id),
                money=int(row.money),
                number=str(row.number),
                created_at=to_iso(row.created_at),
            )
            for row in withdraws
        ],
    )
