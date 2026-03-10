from fastapi import APIRouter, Depends, HTTPException

from auth_utils import validate_telegram_init_data
from core.constants import ACCESS_TOKEN_TTL_SECONDS
from core.security import create_jwt, extract_telegram_user, jwt_secret, validate_init_data_ttl
from core.settings import get_settings
from schemas.auth import AuthRequest, AuthResponse, AuthUser
from src.config import Settings


router = APIRouter(prefix="/api", tags=["auth"])


@router.post("/auth/telegram", response_model=AuthResponse)
async def auth_telegram(
    body: AuthRequest,
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    if not body.initData:
        raise HTTPException(status_code=400, detail="initData bo'sh")

    token = settings.bot.token.get_secret_value()
    validated = validate_telegram_init_data(body.initData, token)
    if not validated:
        raise HTTPException(status_code=401, detail="initData noto'g'ri")

    validate_init_data_ttl(validated)
    user_id, first_name, username = extract_telegram_user(validated)

    if user_id not in settings.bot.admins:
        raise HTTPException(status_code=403, detail="Admin huquqi yo'q")

    access_token = create_jwt(
        {
            "sub": str(user_id),
            "username": username,
            "first_name": first_name,
            "is_admin": True,
        },
        jwt_secret(settings),
        ttl_seconds=ACCESS_TOKEN_TTL_SECONDS,
    )

    return AuthResponse(
        success=True,
        access_token=access_token,
        expires_in=ACCESS_TOKEN_TTL_SECONDS,
        user=AuthUser(
            user_id=user_id,
            first_name=first_name,
            username=username,
        ),
    )
