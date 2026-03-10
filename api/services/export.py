import csv
import io
from typing import Any

from aiogram import Bot
from aiogram.types import BufferedInputFile
from fastapi import HTTPException
from fastapi.responses import StreamingResponse

from src.config import Settings


def csv_bytes(rows: list[dict[str, Any]], fieldnames: list[str]) -> bytes:
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=fieldnames)
    writer.writeheader()
    for row in rows:
        writer.writerow({key: row.get(key) for key in fieldnames})
    return buffer.getvalue().encode("utf-8")


def text_bytes(lines: list[str]) -> bytes:
    return "\n".join(lines).encode("utf-8")


def download_response(data: bytes, filename: str, media_type: str) -> StreamingResponse:
    headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
    return StreamingResponse(io.BytesIO(data), media_type=media_type, headers=headers)


async def send_document_to_admin(settings: Settings, chat_id: int, filename: str, data: bytes, caption: str) -> None:
    bot = Bot(token=settings.bot.token.get_secret_value())
    input_file = BufferedInputFile(data, filename=filename)

    try:
        await bot.send_document(chat_id=chat_id, document=input_file, caption=caption)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Telegramga fayl yuborib bo'lmadi: {exc}") from exc
    finally:
        await bot.session.close()
