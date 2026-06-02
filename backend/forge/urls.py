"""URL routes for the Forge backend API."""

from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from accounts.views import LoginView, LogoutView, MeView, TenancyContextView
from agents.views import AgentViewSet
from ai_authoring.views import AiAuthoringJobDetailView, ExpandResourceView, GenerateAgentView
from core.api import health
from library.views import ResourceViewSet

router = DefaultRouter()
router.register("agents", AgentViewSet, basename="agent")
router.register("library/resources", ResourceViewSet, basename="resource")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/auth/me/", MeView.as_view(), name="auth-me"),
    path("api/auth/login/", LoginView.as_view(), name="auth-login"),
    path("api/auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("api/tenancy/context/", TenancyContextView.as_view(), name="tenancy-context"),
    path("api/ai/generate-agent/", GenerateAgentView.as_view(), name="ai-generate-agent"),
    path("api/ai/expand-resource/", ExpandResourceView.as_view(), name="ai-expand-resource"),
    path("api/ai/jobs/<uuid:pk>/", AiAuthoringJobDetailView.as_view(), name="ai-job-detail"),
    path("api/", include(router.urls)),
]
