"""Tests for organization, team, and membership tenancy behavior."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization, Team
from core.permissions import user_can_access_org


@pytest.mark.django_db
def test_user_can_access_only_joined_organization():
    user = User.objects.create_user(username="ada", password="password")
    joined = Organization.objects.create(name="Joined Org", slug="joined")
    other = Organization.objects.create(name="Other Org", slug="other")
    Membership.objects.create(user=user, organization=joined, role=Membership.Role.ADMIN)

    assert user_can_access_org(user, joined) is True
    assert user_can_access_org(user, other) is False


@pytest.mark.django_db
def test_tenancy_context_returns_authenticated_memberships():
    user = User.objects.create_user(username="grace", password="password")
    org = Organization.objects.create(name="Compiler Guild", slug="compiler-guild")
    team = Team.objects.create(organization=org, name="Prompt Team", slug="prompt-team")
    Membership.objects.create(
        user=user,
        organization=org,
        team=team,
        role=Membership.Role.EDITOR,
    )

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.get("/api/tenancy/context/")

    assert response.status_code == 200
    assert response.json()["memberships"][0]["organization"]["slug"] == "compiler-guild"
    assert response.json()["memberships"][0]["team"]["slug"] == "prompt-team"
