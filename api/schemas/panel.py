from pydantic import BaseModel, Field, model_validator


class PanelSnapshot(BaseModel):
    money: int
    referall_money: int
    minimal_withdraw: int
    bot_status: bool


class PanelUpdateRequest(BaseModel):
    money: int | None = Field(default=None, ge=0)
    referall_money: int | None = Field(default=None, ge=0)
    minimal_withdraw: int | None = Field(default=None, ge=0)
    bot_status: bool | None = None

    @model_validator(mode="after")
    def validate_any_field(self) -> "PanelUpdateRequest":
        if all(getattr(self, field) is None for field in ("money", "referall_money", "minimal_withdraw", "bot_status")):
            raise ValueError("Hech bo'lmasa bitta maydon yuborilishi kerak")
        return self
