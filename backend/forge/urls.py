"""URL routes for the Forge backend API."""

from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from accounts.views import TenancyContextView
from agents.views import AgentViewSet
from core.api import health
from library.views import ResourceViewSet

router = DefaultRouter()
router.register("agents", AgentViewSet, basename="agent")
router.register("library/resources", ResourceViewSet, basename="resource")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/tenancy/context/", TenancyContextView.as_view(), name="tenancy-context"),
    path("api/", include(router.urls)),
]
