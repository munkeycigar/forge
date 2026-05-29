"""Tests for assisted agent resource-version upgrades."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization
from agents.models import Agent, AgentResourcePin
from agents.services.upgrades import apply_pin_upgrade, list_outdated_pins
from library.models import Resource, ResourceVersion
from library.services import create_resource_version, create_resource_with_version


def create_member(username: str = "ada"):
    user = User.objects.create_user(username=username, password="password")
    organization = Organization.objects.create(name=f"{username.title()} Org", slug=f"{username}-org")
    Membership.objects.create(
        user=user,
        organization=organization,
        role=Membership.Role.ADMIN,
    )
    return user, organization


@pytest.mark.django_db
def test_outdated_pin_detection_returns_latest_version_diff_preview():
    user, organization = create_member()
    resource = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Reviewer",
        description="Reviews code.",
        body="Check correctness.",
        schema={},
    )
    old_version = resource.latest_version
    new_version = create_resource_version(
        actor=user,
        resource=resource,
        body="Check correctness and tests.",
        schema={},
        change_summary="Add test review.",
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Review Agent",
        role="You review code.",
    )
    pin = AgentResourcePin.objects.create(
        agent=agent,
        resource_version=old_version,
        sort_order=1,
    )

    outdated = list_outdated_pins(agent=agent, actor=user)

    assert len(outdated) == 1
    preview = outdated[0]
    assert preview["pin_id"] == pin.id
    assert preview["resource_id"] == resource.id
    assert preview["resource_title"] == "Reviewer"
    assert preview["resource_type"] == Resource.ResourceType.SKILL
    assert preview["current_version_id"] == old_version.id
    assert preview["latest_version_id"] == new_version.id
    assert preview["diff"]["from_version"] == 1
    assert preview["diff"]["to_version"] == 2
    assert preview["diff"]["summary"] == "Add test review."
    assert "-Check correctness." in preview["diff"]["unified_diff"]
    assert "+Check correctness and tests." in preview["diff"]["unified_diff"]


@pytest.mark.django_db
def test_apply_pin_upgrade_updates_pin_without_mutating_resource_versions():
    user, organization = create_member()
    resource = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Reviewer",
        description="Reviews code.",
        body="Check correctness.",
        schema={},
    )
    old_version = resource.latest_version
    new_version = create_resource_version(
        actor=user,
        resource=resource,
        body="Check correctness and tests.",
        schema={},
        change_summary="Add test review.",
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Review Agent",
        role="You review code.",
    )
    pin = AgentResourcePin.objects.create(agent=agent, resource_version=old_version)

    apply_pin_upgrade(pin=pin, target_version=new_version, actor=user)

    pin.refresh_from_db()
    assert pin.resource_version_id == new_version.id
    assert ResourceVersion.objects.filter(resource=resource).count() == 2
    old_version.refresh_from_db()
    new_version.refresh_from_db()
    assert old_version.body == "Check correctness."
    assert new_version.body == "Check correctness and tests."


@pytest.mark.django_db
def test_upgrade_endpoint_lists_outdated_pins_and_applies_selected_upgrades():
    user, organization = create_member()
    resource = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.RULESET,
        title="Engineering Rules",
        description="Standards.",
        body="Use small functions.",
        schema={},
    )
    old_version = resource.latest_version
    new_version = create_resource_version(
        actor=user,
        resource=resource,
        body="Use small functions with explicit tests.",
        schema={},
        change_summary="Add testing rule.",
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Planning Agent",
        role="You plan software work.",
    )
    pin = AgentResourcePin.objects.create(agent=agent, resource_version=old_version)

    client = APIClient()
    client.force_authenticate(user=user)
    list_response = client.get(f"/api/agents/{agent.id}/upgrades/")

    assert list_response.status_code == 200
    preview = list_response.json()[0]
    assert preview["pinId"] == str(pin.id)
    assert preview["resourceId"] == str(resource.id)
    assert preview["currentVersionId"] == str(old_version.id)
    assert preview["latestVersionId"] == str(new_version.id)
    assert preview["resourceName"] == "Engineering Rules"
    assert preview["resourceType"] == Resource.ResourceType.RULESET
    assert preview["diff"]["fromVersion"] == 1
    assert preview["diff"]["toVersion"] == 2
    assert preview["diff"]["summary"] == "Add testing rule."
    assert "+Use small functions with explicit tests." in preview["diff"]["unifiedDiff"]

    apply_response = client.post(
        f"/api/agents/{agent.id}/upgrades/apply/",
        {"upgrades": [{"pinId": str(pin.id), "targetVersionId": str(new_version.id)}]},
        format="json",
    )

    assert apply_response.status_code == 200
    payload = apply_response.json()
    assert payload["pins"][0]["id"] == str(pin.id)
    assert payload["pins"][0]["resourceVersionId"] == str(new_version.id)
    pin.refresh_from_db()
    assert pin.resource_version_id == new_version.id
