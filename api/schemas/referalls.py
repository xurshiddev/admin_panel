from pydantic import BaseModel, field_validator

from core.constants import LOWER_SNAKE_PATTERN


class ReferallListItem(BaseModel):
    name: str
    existing_user_count: int
    new_user_count: int
    total_users: int
    voted_count: int
    not_voted_count: int
    ref_link: str


class CreateReferallRequest(BaseModel):
    name: str

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("name bo'sh bo'lmasligi kerak")
        if not LOWER_SNAKE_PATTERN.match(value):
            raise ValueError("name faqat kichik harf, raqam va '_' dan iborat bo'lishi kerak")
        return value
