"""Tenant-aware permission helpers shared by API views and services."""

from django.contrib.auth.models import AnonymousUser


def user_can_access_org(user, organization) -> bool:
    if user is None or isinstance(user, AnonymousUser) or not user.is_authenticated:
        return False
    return organization.memberships.filter(user=user).exists()


def filter_org_queryset_for_user(queryset, user):
    if user is None or isinstance(user, AnonymousUser) or not user.is_authenticated:
        return queryset.none()
    return queryset.filter(organization__memberships__user=user).distinct()
