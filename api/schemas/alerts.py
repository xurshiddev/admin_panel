from pydantic import BaseModel


class AlertItem(BaseModel):
    code: str
    severity: str
    title: str
    description: str
    value: float | int | None = None


class AlertsResponse(BaseModel):
    items: list[AlertItem]

