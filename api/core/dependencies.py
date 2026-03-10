from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.security import decode_jwt, jwt_secret
from core.settings import get_settings
from schemas.auth import AdminPrincipal
from src.config import Settings


auth_scheme = HTTPBearer(auto_error=False)


async def require_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(auth_scheme),
    settings: Settings = Depends(get_settings),
) -> AdminPrincipal:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authorization token topilmadi")

    payload = decode_jwt(credentials.credentials, jwt_secret(settings))

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Token noto'g'ri: sub yo'q") from exc

    if payload.get("is_admin") is not True:
        raise HTTPException(status_code=403, detail="Admin huquqi yo'q")

    if user_id not in settings.bot.admins:
        raise HTTPException(status_code=403, detail="Admin huquqi bekor qilingan")

    return AdminPrincipal(
        user_id=user_id,
        username=payload.get("username"),
        first_name=payload.get("first_name"),
    )
