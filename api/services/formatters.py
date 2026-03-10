from datetime import UTC, datetime
from typing import Any


def to_iso(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.astimezone(UTC).isoformat()
    return None
