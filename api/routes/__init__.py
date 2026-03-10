from fastapi import APIRouter

from routes.admin_apps import router as admin_apps_router
from routes.admin_dashboard import router as admin_dashboard_router
from routes.admin_metrics import router as admin_metrics_router
from routes.admin_panel import router as admin_panel_router
from routes.admin_referalls import router as admin_referalls_router
from routes.admin_stats import router as admin_stats_router
from routes.admin_users import router as admin_users_router
from routes.admin_withdraws import router as admin_withdraws_router
from routes.auth import router as auth_router
from routes.health import router as health_router


api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(admin_stats_router)
api_router.include_router(admin_metrics_router)
api_router.include_router(admin_dashboard_router)
api_router.include_router(admin_users_router)
api_router.include_router(admin_withdraws_router)
api_router.include_router(admin_panel_router)
api_router.include_router(admin_apps_router)
api_router.include_router(admin_referalls_router)
