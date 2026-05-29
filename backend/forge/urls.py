"""URL routes for the Forge backend API."""

from django.contrib import admin
from django.urls import path

from accounts.views import TenancyContextView
from core.api import health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/tenancy/context/", TenancyContextView.as_view(), name="tenancy-context"),
]
