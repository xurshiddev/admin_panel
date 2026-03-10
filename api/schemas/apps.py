from pydantic import BaseModel, field_validator


class AppListItem(BaseModel):
    id: int
    application_id: str
    bot_url: str
    is_active: bool
    title: str


class AppsListResponse(BaseModel):
    items: list[AppListItem]
    page: int
    page_size: int
    total: int
    total_pages: int


class AddAppRequest(BaseModel):
    source: str

    @field_validator("source")
    @classmethod
    def validate_source(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("source bo'sh bo'lmasligi kerak")
        return value


class UpdateAppRequest(BaseModel):
    is_active: bool
