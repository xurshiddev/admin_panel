"""Telegram WebApp initData validation (HMAC-SHA256)."""
from __future__ import annotations

import hmac
import hashlib
from urllib.parse import parse_qsl


def validate_telegram_init_data(init_data: str, bot_token: str) -> dict | None:
    """
    Validate Telegram WebApp initData and return parsed data if valid.
    Returns None if invalid.
    Telegram: secret_key = HMAC_SHA256(key="WebAppData", msg=bot_token)
    """
    if not init_data or not bot_token:
        return None

    try:
        # Telegram uses URL-decoded key/value pairs for data_check_string.
        parsed_data = dict(parse_qsl(init_data, keep_blank_values=True, strict_parsing=True))
        received_hash = parsed_data.pop("hash", None)
        if not received_hash:
            return None

        # data_check_string: sorted by key, format key=value (URL-decoded values)
        data_check_string = "\n".join(
            f"{k}={v}" for k, v in sorted(parsed_data.items(), key=lambda x: x[0])
        )
        # Telegram: "secret key is HMAC-SHA256 of bot's token with WebAppData used as key"
        secret_key = hmac.new(
            b"WebAppData",
            bot_token.encode("utf-8"),
            hashlib.sha256,
        ).digest()
        computed_hash = hmac.new(
            secret_key,
            data_check_string.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(computed_hash, received_hash):
            return None

        # Return decoded values except hash.
        return parsed_data
    except Exception:
        return None
