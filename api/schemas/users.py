from pydantic import BaseModel, Field, model_validator


class UserListItem(BaseModel):
    id: int
    username: str | None = None
    balance: int
    referalls_count: int
    is_active: bool
    referal_by: str | None = None
    referrer_id: int | None = None
    created_at: str | None = None
    updated_at: str | None = None


class UsersListResponse(BaseModel):
    items: list[UserListItem]
    page: int
    page_size: int
    total: int
    total_pages: int


class UserUpdateRequest(BaseModel):
    is_active: bool | None = None
    balance_set: int | None = Field(default=None, ge=0)
    balance_delta: int | None = None

    @model_validator(mode="after")
    def validate_payload(self) -> "UserUpdateRequest":
        if all(getattr(self, key) is None for key in ("is_active", "balance_set", "balance_delta")):
            raise ValueError("Hech bo'lmasa bitta maydon yuborilishi kerak")
        if self.balance_set is not None and self.balance_delta is not None:
            raise ValueError("balance_set va balance_delta birga yuborilmaydi")
        return self


class UserNumberActivityItem(BaseModel):
    id: int
    number: int
    app_id: str | None = None
    voted: bool
    referal: str | None = None
    created_at: str | None = None


class UserWithdrawActivityItem(BaseModel):
    id: int
    money: int
    number: str
    created_at: str | None = None


class UserActivityResponse(BaseModel):
    user: UserListItem
    numbers: list[UserNumberActivityItem]
    withdraws: list[UserWithdrawActivityItem]
