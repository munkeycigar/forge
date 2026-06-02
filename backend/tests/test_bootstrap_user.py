"""Tests for the env-driven production admin bootstrap command."""

import pytest
from django.contrib.auth.models import User
from django.core.management import call_command

from accounts.models import Membership, Organization
from library.models import Resource


@pytest.mark.django_db
def test_bootstrap_user_is_noop_without_env(monkeypatch):
    monkeypatch.delenv("FORGE_ADMIN_USERNAME", raising=False)
    monkeypatch.delenv("FORGE_ADMIN_PASSWORD", raising=False)
    call_command("bootstrap_user")
    assert User.objects.count() == 0


@pytest.mark.django_db
def test_bootstrap_user_creates_admin_org_and_membership(monkeypatch):
    monkeypatch.setenv("FORGE_ADMIN_USERNAME", "ops")
    monkeypatch.setenv("FORGE_ADMIN_PASSWORD", "s3cret-pw")
    monkeypatch.setenv("FORGE_ADMIN_ORG", "Leorey")
    monkeypatch.setenv("FORGE_ADMIN_SUPERUSER", "true")
    monkeypatch.setenv("FORGE_SEED_STARTER", "false")

    call_command("bootstrap_user")

    user = User.objects.get(username="ops")
    assert user.is_superuser and user.is_staff
    assert user.check_password("s3cret-pw")
    organization = Organization.objects.get(name="Leorey")
    assert Membership.objects.filter(
        user=user, organization=organization, role=Membership.Role.OWNER
    ).exists()


@pytest.mark.django_db
def test_bootstrap_user_updates_password_and_is_idempotent(monkeypatch):
    monkeypatch.setenv("FORGE_ADMIN_USERNAME", "ops")
    monkeypatch.setenv("FORGE_ADMIN_PASSWORD", "first-pw")
    monkeypatch.setenv("FORGE_SEED_STARTER", "false")
    call_command("bootstrap_user")

    monkeypatch.setenv("FORGE_ADMIN_PASSWORD", "second-pw")
    call_command("bootstrap_user")

    user = User.objects.get(username="ops")
    assert user.check_password("second-pw")
    assert User.objects.filter(username="ops").count() == 1


@pytest.mark.django_db
def test_bootstrap_user_seeds_starter_library_by_default(monkeypatch):
    monkeypatch.setenv("FORGE_ADMIN_USERNAME", "ops")
    monkeypatch.setenv("FORGE_ADMIN_PASSWORD", "pw")
    monkeypatch.setenv("FORGE_ADMIN_ORG", "Leorey")
    monkeypatch.delenv("FORGE_SEED_STARTER", raising=False)

    call_command("bootstrap_user")

    organization = Organization.objects.get(name="Leorey")
    assert Resource.objects.filter(organization=organization).count() >= 10
