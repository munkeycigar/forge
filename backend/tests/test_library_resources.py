"""Tests for tenant-scoped immutable library resource versioning."""

import pytest
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from rest_framework.test import APIClient

from accounts.models import Membership, Organization
from library.models import Resource, ResourceVersion
from library.services import create_resource_version, create_resource_with_version


@pytest.mark.django_db
def test_create_resource_with_initial_version():
    user = User.objects.create_user(username="ada", password="password")
    org = Organization.objects.create(name="Forge Org", slug="forge")
    Membership.objects.create(user=user, organization=org, role=Membership.Role.ADMIN)

    resource = create_resource_with_version(
        actor=user,
        organization=org,
        resource_type=Resource.ResourceType.SKILL,
        title="Test Writer",
        description="Writes useful tests.",
        body="Always write focused tests first.",
        schema={},
    )

    assert resource.versions.count() == 1
    assert resource.latest_version.version_number == 1
    assert resource.latest_version.body == "Always write focused tests first."
    assert resource.latest_version.schema == {}
    assert resource.latest_version.created_by == user


@pytest.mark.django_db
def test_new_resource_version_does_not_mutate_previous_version():
    user = User.objects.create_user(username="grace", password="password")
    org = Organization.objects.create(name="Forge Org", slug="forge")
    Membership.objects.create(user=user, organization=org, role=Membership.Role.ADMIN)
    resource = create_resource_with_version(
        actor=user,
        organization=org,
        resource_type=Resource.ResourceType.RULESET,
        title="Python Rules",
        description="Python standards.",
        body="Use type hints.",
        schema={},
    )

    first_version_id = resource.latest_version.id
    second = create_resource_version(
        actor=user,
        resource=resource,
        body="Use type hints and pytest.",
        schema={},
        change_summary="Add pytest standard.",
    )

    first = ResourceVersion.objects.get(id=first_version_id)
    assert second.version_number == 2
    assert first.body == "Use type hints."
    assert resource.latest_version.body == "Use type hints and pytest."


@pytest.mark.django_db
def test_resource_version_records_are_immutable_after_creation():
    user = User.objects.create_user(username="linus", password="password")
    org = Organization.objects.create(name="Forge Org", slug="forge")
    Membership.objects.create(user=user, organization=org, role=Membership.Role.ADMIN)
    resource = create_resource_with_version(
        actor=user,
        organization=org,
        resource_type=Resource.ResourceType.TOOL,
        title="Issue Lookup",
        description="Lookup tool schema.",
        body="Schema-only tool.",
        schema={"type": "object"},
    )

    version = resource.latest_version
    version.body = "Mutated body."

    with pytest.raises(ValidationError):
        version.save()

    version.refresh_from_db()
    assert version.body == "Schema-only tool."


@pytest.mark.django_db
def test_resource_api_list_is_filtered_to_user_memberships():
    user = User.objects.create_user(username="ada", password="password")
    other_user = User.objects.create_user(username="grace", password="password")
    visible_org = Organization.objects.create(name="Visible Org", slug="visible")
    hidden_org = Organization.objects.create(name="Hidden Org", slug="hidden")
    Membership.objects.create(user=user, organization=visible_org, role=Membership.Role.ADMIN)
    Membership.objects.create(user=other_user, organization=hidden_org, role=Membership.Role.ADMIN)
    create_resource_with_version(
        actor=user,
        organization=visible_org,
        resource_type=Resource.ResourceType.SKILL,
        title="Visible Skill",
        description="Visible to Ada.",
        body="Visible instructions.",
        schema={},
    )
    create_resource_with_version(
        actor=other_user,
        organization=hidden_org,
        resource_type=Resource.ResourceType.SKILL,
        title="Hidden Skill",
        description="Hidden from Ada.",
        body="Hidden instructions.",
        schema={},
    )

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.get("/api/library/resources/")

    assert response.status_code == 200
    assert [resource["title"] for resource in response.json()] == ["Visible Skill"]


@pytest.mark.django_db
def test_resource_api_detail_hides_cross_tenant_resources():
    user = User.objects.create_user(username="ada", password="password")
    other_user = User.objects.create_user(username="grace", password="password")
    visible_org = Organization.objects.create(name="Visible Org", slug="visible")
    hidden_org = Organization.objects.create(name="Hidden Org", slug="hidden")
    Membership.objects.create(user=user, organization=visible_org, role=Membership.Role.ADMIN)
    Membership.objects.create(user=other_user, organization=hidden_org, role=Membership.Role.ADMIN)
    hidden_resource = create_resource_with_version(
        actor=other_user,
        organization=hidden_org,
        resource_type=Resource.ResourceType.RULESET,
        title="Hidden Rules",
        description="Hidden from Ada.",
        body="Hidden standards.",
        schema={},
    )

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.get(f"/api/library/resources/{hidden_resource.id}/")

    assert response.status_code == 404
