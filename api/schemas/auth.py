from pydantic import BaseModel


class AuthRequest(BaseModel):
    initData: str


class AuthUser(BaseModel):
    user_id: int
    first_name: str | None = None
    username: str | None = None


class AuthResponse(BaseModel):
    success: bool
    access_token: str
    expires_in: int
    user: AuthUser


class AdminPrincipal(BaseModel):
    user_id: int
    first_name: str | None = None
    username: str | None = None
