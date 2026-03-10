from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from core.db import get_session
from core.dependencies import require_admin
from core.settings import get_settings
from schemas.auth import AdminPrincipal
from schemas.referalls import CreateReferallRequest, ReferallListItem
from src.config import Settings
from src.db.models import Numbers, Referall


router = APIRouter(prefix="/api/admin", tags=["admin-referalls"])


@router.get("/referalls", response_model=list[ReferallListItem])
async def referalls(
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> list[ReferallListItem]:
    referalls_list = await Referall.get_all_referalls(session)

    items: list[ReferallListItem] = []
    for ref in referalls_list:
        if not ref.name:
            continue

        voted_count = await Numbers.get_total_voted_count_of_referal(session, ref.name)
        not_voted_count = await Numbers.get_total_not_voted_count_of_referal(session, ref.name)
        total_users = int(ref.existing_user_count) + int(ref.new_user_count)

        items.append(
            ReferallListItem(
                name=ref.name,
                existing_user_count=int(ref.existing_user_count),
                new_user_count=int(ref.new_user_count),
                total_users=total_users,
                voted_count=int(voted_count),
                not_voted_count=int(not_voted_count),
                ref_link=f"https://t.me/{settings.bot.username}?start={ref.name}",
            )
        )

    return items


@router.post("/referalls", response_model=ReferallListItem)
async def create_referall(
    body: CreateReferallRequest,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> ReferallListItem:
    existing = await Referall.get_referall(session, body.name)
    if existing:
        raise HTTPException(status_code=409, detail="Bu referall allaqachon mavjud")

    ref = Referall(name=body.name)
    session.add(ref)
    await session.commit()
    await session.refresh(ref)

    return ReferallListItem(
        name=body.name,
        existing_user_count=int(ref.existing_user_count),
        new_user_count=int(ref.new_user_count),
        total_users=int(ref.existing_user_count) + int(ref.new_user_count),
        voted_count=0,
        not_voted_count=0,
        ref_link=f"https://t.me/{settings.bot.username}?start={body.name}",
    )


@router.delete("/referalls/{name}")
async def delete_referall(
    name: str,
    session: AsyncSession = Depends(get_session),
    _: AdminPrincipal = Depends(require_admin),
) -> dict[str, bool]:
    ref = await Referall.get_referall(session, name)
    if not ref:
        raise HTTPException(status_code=404, detail="Referall topilmadi")

    await session.delete(ref)
    await session.commit()
    return {"success": True}
