import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException

from src.config import Settings

from core.constants import ACCESS_TOKEN_TTL_SECONDS, INIT_DATA_TTL_SECONDS


def _base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("utf-8")


def _base64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("utf-8"))


def jwt_secret(settings: Settings) -> bytes:
    token = settings.bot.token.get_secret_value().encode("utf-8")
    return hashlib.sha256(token + b"|admin-miniapp").digest()


def create_jwt(payload: dict[str, Any], secret: bytes, ttl_seconds: int = ACCESS_TOKEN_TTL_SECONDS) -> str:
    now = int(datetime.now(tz=UTC).timestamp())
    token_payload = {
        **payload,
        "iat": now,
        "exp": now + ttl_seconds,
    }
    header = {"alg": "HS256", "typ": "JWT"}

    encoded_header = _base64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    encoded_payload = _base64url_encode(json.dumps(token_payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{encoded_header}.{encoded_payload}".encode("utf-8")

    signature = hmac.new(secret, signing_input, hashlib.sha256).digest()
    encoded_signature = _base64url_encode(signature)
    return f"{encoded_header}.{encoded_payload}.{encoded_signature}"


def decode_jwt(token: str, secret: bytes) -> dict[str, Any]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")

        encoded_header, encoded_payload, encoded_signature = parts
        signing_input = f"{encoded_header}.{encoded_payload}".encode("utf-8")
        expected_signature = hmac.new(secret, signing_input, hashlib.sha256).digest()
        received_signature = _base64url_decode(encoded_signature)

        if not hmac.compare_digest(expected_signature, received_signature):
            raise ValueError("Invalid signature")

        payload = json.loads(_base64url_decode(encoded_payload).decode("utf-8"))
        exp = payload.get("exp")
        if not isinstance(exp, int):
            raise ValueError("exp missing")

        now = int(datetime.now(tz=UTC).timestamp())
        if exp <= now:
            raise ValueError("Token expired")

        return payload
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Token noto'g'ri: {exc}") from exc


def extract_telegram_user(validated: dict[str, str]) -> tuple[int, str | None, str | None]:
    user_raw = validated.get("user")
    if not user_raw:
        raise HTTPException(status_code=401, detail="User ma'lumotlari yo'q")

    try:
        user_obj = json.loads(user_raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=401, detail="User formati noto'g'ri") from exc

    user_id_raw = user_obj.get("id")
    if user_id_raw is None:
        raise HTTPException(status_code=401, detail="User id yo'q")

    try:
        user_id = int(user_id_raw)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="User id noto'g'ri") from exc

    first_name = user_obj.get("first_name") or user_obj.get("firstName")
    username = user_obj.get("username") or user_obj.get("userName")
    return user_id, first_name, username


def validate_init_data_ttl(validated: dict[str, str], ttl_seconds: int = INIT_DATA_TTL_SECONDS) -> None:
    auth_date_raw = validated.get("auth_date")
    if not auth_date_raw:
        raise HTTPException(status_code=401, detail="auth_date yo'q")

    try:
        auth_date = int(auth_date_raw)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="auth_date noto'g'ri") from exc

    now = int(datetime.now(tz=UTC).timestamp())
    if auth_date > now + 60:
        raise HTTPException(status_code=401, detail="auth_date noto'g'ri")

    if now - auth_date > ttl_seconds:
        raise HTTPException(status_code=401, detail="initData muddati o'tgan")
