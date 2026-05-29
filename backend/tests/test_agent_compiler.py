"""Tests for agent manifests, exact pins, and deterministic prompt compilation."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization
from agents.models import Agent, AgentResourcePin, CompiledPromptSnapshot
from agents.services.compiler import compile_agent_prompt
from library.models import Resource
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
def test_compile_agent_prompt_uses_exact_pinned_versions_in_order():
    user, organization = create_member()
    skill = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Test Writer",
        description="Writes tests.",
        body="Write tests before implementation.",
        schema={},
    )
    pinned_skill_version = skill.latest_version
    create_resource_version(
        actor=user,
        resource=skill,
        body="Only write tests after implementation.",
        schema={},
        change_summary="Change testing order.",
    )
    ruleset = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.RULESET,
        title="Engineering Rules",
        description="Standards.",
        body="Use small functions.",
        schema={},
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Planning Engineer",
        role="You are a careful software engineer.",
        instructions="Prefer explicit interfaces.",
        canvas_layout={"nodes": [], "edges": []},
        compilation_settings={"format": "markdown"},
    )
    AgentResourcePin.objects.create(
        agent=agent,
        resource_version=pinned_skill_version,
        sort_order=2,
    )
    AgentResourcePin.objects.create(
        agent=agent,
        resource_version=ruleset.latest_version,
        sort_order=1,
    )

    compiled = compile_agent_prompt(agent=agent, actor=user)

    assert "You are a careful software engineer." in compiled.prompt
    assert "Prefer explicit interfaces." in compiled.prompt
    assert "Use small functions." in compiled.prompt
    assert "Write tests before implementation." in compiled.prompt
    assert "Only write tests after implementation." not in compiled.prompt
    assert compiled.prompt.index("Use small functions.") < compiled.prompt.index(
        "Write tests before implementation."
    )
    assert compiled.source_version_ids == [ruleset.latest_version.id, pinned_skill_version.id]


@pytest.mark.django_db
def test_agent_api_create_stores_manifest_layout_settings_and_exact_pins():
    user, organization = create_member()
    resource = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.TOOL,
        title="Issue Lookup",
        description="Looks up issues.",
        body="Use the schema to search issues.",
        schema={"type": "object", "properties": {"query": {"type": "string"}}},
    )

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.post(
        "/api/agents/",
        {
            "organizationId": str(organization.id),
            "name": "Support Agent",
            "role": "You triage support issues.",
            "instructions": "Ask for missing reproduction details.",
            "pins": [{"resourceVersionId": str(resource.latest_version.id), "sortOrder": 10}],
            "canvas": {"nodes": [{"id": "agent"}], "edges": []},
            "compilationSettings": {"includeToolSchemas": True},
        },
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["name"] == "Support Agent"
    assert payload["organizationId"] == str(organization.id)
    assert payload["pins"][0]["resourceVersionId"] == str(resource.latest_version.id)
    agent = Agent.objects.get(id=payload["id"])
    assert agent.role == "You triage support issues."
    assert agent.instructions == "Ask for missing reproduction details."
    assert agent.canvas_layout == {"nodes": [{"id": "agent"}], "edges": []}
    assert agent.compilation_settings == {"includeToolSchemas": True}
    assert agent.resource_pins.get().resource_version_id == resource.latest_version.id


@pytest.mark.django_db
def test_compile_endpoint_creates_compiled_prompt_snapshot():
    user, organization = create_member()
    resource = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Reviewer",
        description="Reviews code.",
        body="Check correctness and missing tests.",
        schema={},
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Review Agent",
        role="You review code.",
        instructions="Be specific.",
    )
    AgentResourcePin.objects.create(agent=agent, resource_version=resource.latest_version)

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.post(f"/api/agents/{agent.id}/compile/", {}, format="json")

    assert response.status_code == 201
    payload = response.json()
    assert payload["agentId"] == str(agent.id)
    assert payload["sourceVersionIds"] == [str(resource.latest_version.id)]
    assert "Check correctness and missing tests." in payload["compiledPrompt"]
    snapshot = CompiledPromptSnapshot.objects.get(agent=agent)
    assert snapshot.compiled_prompt == payload["compiledPrompt"]
    assert snapshot.source_version_ids == [str(resource.latest_version.id)]


@pytest.mark.django_db
def test_agent_api_rejects_org_update_that_would_orphan_existing_pins():
    user = User.objects.create_user(username="grace", password="password")
    first_org = Organization.objects.create(name="First Org", slug="first")
    second_org = Organization.objects.create(name="Second Org", slug="second")
    Membership.objects.create(user=user, organization=first_org, role=Membership.Role.ADMIN)
    Membership.objects.create(user=user, organization=second_org, role=Membership.Role.ADMIN)
    resource = create_resource_with_version(
        actor=user,
        organization=first_org,
        resource_type=Resource.ResourceType.SKILL,
        title="Reviewer",
        description="Reviews code.",
        body="Check correctness.",
        schema={},
    )
    agent = Agent.objects.create(
        organization=first_org,
        created_by=user,
        title="Review Agent",
        role="You review code.",
    )
    AgentResourcePin.objects.create(agent=agent, resource_version=resource.latest_version)

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.patch(
        f"/api/agents/{agent.id}/",
        {"organizationId": str(second_org.id)},
        format="json",
    )

    assert response.status_code == 400
    agent.refresh_from_db()
    assert agent.organization_id == first_org.id
