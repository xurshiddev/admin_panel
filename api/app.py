import sys
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

# Ensure project root is in path for src imports.
_project_root = Path(__file__).resolve().parent.parent.parent
if str(_project_root) not in sys.path:
    sys.path.insert(0, str(_project_root))
# Ensure api dir is in path for `fastapi dev app.py` style execution.
_api_dir = Path(__file__).resolve().parent
if str(_api_dir) not in sys.path:
    sys.path.insert(0, str(_api_dir))

from core.db import dispose_engine
from core.settings import allowed_origins, get_settings
from routes import api_router


def _resolve_frontend_build_id(frontend_dist: Path) -> str | None:
    assets_dir = frontend_dist / "assets"
    if not assets_dir.exists():
        return None

    builds = sorted(assets_dir.glob("index*.js"), key=lambda path: path.stat().st_mtime, reverse=True)
    if not builds:
        return None

    stem = builds[0].stem
    return stem.split("-", 1)[1] if "-" in stem else f"{stem}-{int(builds[0].stat().st_mtime)}"


def create_app() -> FastAPI:
    settings = get_settings()

    fastapi_app = FastAPI(title="Admin Panel API")
    fastapi_app.add_middleware(GZipMiddleware, minimum_size=500)
    fastapi_app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins(settings),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    fastapi_app.include_router(api_router)

    @fastapi_app.on_event("shutdown")
    async def on_shutdown() -> None:
        await dispose_engine()

    frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
    if frontend_dist.exists():
        frontend_build_id = _resolve_frontend_build_id(frontend_dist)

        @fastapi_app.middleware("http")
        async def frontend_cache_control(request: Request, call_next):
            response = await call_next(request)

            path = request.url.path
            if path in {"/", "/index.html"} or path.endswith(".js") or path.endswith(".css"):
                response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate"
                response.headers["Pragma"] = "no-cache"
                response.headers["Expires"] = "0"

            if frontend_build_id:
                response.headers["X-Admin-Build"] = frontend_build_id

            return response

        fastapi_app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
    else:

        @fastapi_app.get("/")
        async def home() -> str:
            return "<h1>Admin Panel</h1><p>Frontend uchun: <code>cd admin_panel/frontend && npm run build</code></p>"

    return fastapi_app


app = create_app()
