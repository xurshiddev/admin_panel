import asyncio
from typing import Any

import aiohttp
from fastapi import HTTPException

from core.constants import UUID_PATTERN


def parse_app_id(source: str) -> str:
    match = UUID_PATTERN.search(source.strip())
    if not match:
        raise HTTPException(status_code=400, detail="source ichidan app_id (uuid) topilmadi")
    return match.group(1)


async def fetch_openbudget_payload(application_id: str) -> dict[str, Any]:
    url = f"https://openbudget.uz/api/v1/initiatives/{application_id}"
    timeout = aiohttp.ClientTimeout(total=8)

    try:
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.get(url) as response:
                if response.status != 200:
                    return {}
                data = await response.json()
                return data if isinstance(data, dict) else {}
    except Exception:
        return {}


async def fetch_openbudget_titles(application_ids: list[str]) -> dict[str, str]:
    if not application_ids:
        return {}

    timeout = aiohttp.ClientTimeout(total=10)
    connector = aiohttp.TCPConnector(limit=20)

    async def fetch_title(session: aiohttp.ClientSession, app_id: str) -> tuple[str, str]:
        url = f"https://openbudget.uz/api/v1/initiatives/{app_id}"
        try:
            async with session.get(url) as response:
                if response.status != 200:
                    return app_id, app_id
                data = await response.json()
                title = (data or {}).get("quarter_title") or app_id
                return app_id, str(title).replace('"', "")
        except Exception:
            return app_id, app_id

    async with aiohttp.ClientSession(timeout=timeout, connector=connector) as session:
        pairs = await asyncio.gather(*(fetch_title(session, app_id) for app_id in application_ids))

    return dict(pairs)
