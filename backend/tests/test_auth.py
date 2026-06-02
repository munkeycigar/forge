"""Tests for session authentication endpoints."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization


@pytest.mark.django_db
def test_me_anonymous_returns_401():
    assert APIClient().get("/api/auth/me/").status_code == 401


@pytest.mark.django_db
def test_login_returns_user_and_memberships_and_establishes_session():
    user = User.objects.create_user(username="ada", password="pw")
    org = Organization.objects.create(name="Ada Org", slug="ada-org")
    Membership.objects.create(user=user, organization=org, role=Membership.Role.OWNER)

    client = APIClient()
    response = client.post("/api/auth/login/", {"username": "ada", "password": "pw"}, format="json")

    assert response.status_code == 200
    payload = response.json()
    assert payload["user"]["username"] == "ada"
    assert payload["memberships"][0]["organization"]["name"] == "Ada Org"
    # The session persists on the same client.
    assert client.get("/api/auth/me/").status_code == 200


@pytest.mark.django_db
def test_login_invalid_credentials_returns_400():
    User.objects.create_user(username="ada", password="pw")
    response = APIClient().post("/api/auth/login/", {"username": "ada", "password": "wrong"}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_login_creates_personal_workspace_for_user_without_membership():
    User.objects.create_user(username="solo", password="pw")
    client = APIClient()
    response = client.post("/api/auth/login/", {"username": "solo", "password": "pw"}, format="json")

    assert response.status_code == 200
    assert len(response.json()["memberships"]) == 1
    assert Membership.objects.filter(user__username="solo").count() == 1


@pytest.mark.django_db
def test_logout_clears_session():
    User.objects.create_user(username="ada", password="pw")
    client = APIClient()
    client.post("/api/auth/login/", {"username": "ada", "password": "pw"}, format="json")

    assert client.post("/api/auth/logout/").status_code == 204
    assert client.get("/api/auth/me/").status_code == 401
