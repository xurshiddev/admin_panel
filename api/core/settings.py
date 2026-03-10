from urllib.parse import urlparse

from src.config import Settings


def get_settings() -> Settings:
    return Settings()


def allowed_origins(settings: Settings) -> list[str]:
    origins = {
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    }

    raw = (settings.bot.admin_miniapp_url or "").strip()
    if raw:
        parsed = urlparse(raw)
        if parsed.scheme and parsed.netloc:
            origins.add(f"{parsed.scheme}://{parsed.netloc}")

    return sorted(origins)
