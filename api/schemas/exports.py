from enum import Enum

from pydantic import BaseModel


class DeliveryMode(str, Enum):
    download = "download"
    bot = "bot"


class ExportFormat(str, Enum):
    csv = "csv"
    txt = "txt"


class ExportBotResponse(BaseModel):
    success: bool
    detail: str
