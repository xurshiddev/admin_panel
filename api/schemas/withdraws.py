from pydantic import BaseModel


class WithdrawListItem(BaseModel):
    id: int
    user_id: int
    username: str | None = None
    money: int
    number: str
    created_at: str | None = None


class WithdrawsListResponse(BaseModel):
    items: list[WithdrawListItem]
    page: int
    page_size: int
    total: int
    total_pages: int


class WithdrawStatsResponse(BaseModel):
    count: int
    sum: int
    avg: float
    unique_users: int

