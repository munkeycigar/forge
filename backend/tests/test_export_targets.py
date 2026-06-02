"""Tests for multi-target export rendering and the compile export endpoint."""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization
from agents.models import Agent, AgentResourcePin, CompiledPromptSnapshot
from agents.services.export_targets import (
    DEFAULT_TARGETS,
    ManifestDocument,
    ResourceSection,
    render_artifacts,
)
from library.models import Resource
from library.services import create_resource_with_version


def _document() -> ManifestDocument:
    return ManifestDocument(
        name="Frontend Reviewer",
        role="You are a senior frontend engineer.",
        instructions="Review pull requests for correctness.",
        sections=(
            ResourceSection(
                index=1,
                resource_type="ruleset",
                title="DRY",
                description="Don't repeat yourself.",
                version_number=1,
                body="Extract duplicated logic into shared helpers.",
                schema={},
            ),
        ),
        include_tool_schemas=True,
    )


def test_render_artifacts_defaults_to_claude_and_agents():
    artifacts = render_artifacts(_document(), system_prompt="SYS", target_keys=None)
    assert [a["target"] for a in artifacts] == list(DEFAULT_TARGETS)
    assert [a["filename"] for a in artifacts] == ["CLAUDE.md", "AGENTS.md"]


def test_render_artifacts_markdown_includes_role_instructions_and_body():
    [claude] = render_artifacts(_document(), system_prompt="SYS", target_keys=["claude"])
    assert claude["filename"] == "CLAUDE.md"
    assert "# Frontend Reviewer" in claude["content"]
    assert "You are a senior frontend engineer." in claude["content"]
    assert "Review pull requests for correctness." in claude["content"]
    assert "Extract duplicated logic into shared helpers." in claude["content"]


def test_render_artifacts_system_target_uses_system_prompt_verbatim():
    [system] = render_artifacts(_document(), system_prompt="SYSTEM-PROMPT-BODY", target_keys=["system"])
    assert system["content"] == "SYSTEM-PROMPT-BODY"


def test_render_artifacts_rules_target_uses_rules_framing():
    [cursor] = render_artifacts(_document(), system_prompt="SYS", target_keys=["cursor"])
    assert cursor["filename"] == ".cursorrules"
    assert "These rules define how an AI agent must work" in cursor["content"]
    assert "Extract duplicated logic into shared helpers." in cursor["content"]


def test_render_artifacts_reference_mode_points_non_canonical_to_canonical():
    artifacts = render_artifacts(
        _document(),
        system_prompt="SYS",
        target_keys=["claude", "agents", "cursor"],
        canonical="claude",
        reference_mode=True,
    )
    by_target = {a["target"]: a["content"] for a in artifacts}
    # Canonical keeps full content.
    assert "Extract duplicated logic into shared helpers." in by_target["claude"]
    # Non-canonical files defer to the canonical file instead of duplicating it.
    assert "`CLAUDE.md`" in by_target["agents"]
    assert "Extract duplicated logic into shared helpers." not in by_target["agents"]
    assert "`CLAUDE.md`" in by_target["cursor"]


def _member(username: str = "ada"):
    user = User.objects.create_user(username=username, password="password")
    organization = Organization.objects.create(name="Org", slug=f"{username}-org")
    Membership.objects.create(user=user, organization=organization, role=Membership.Role.ADMIN)
    return user, organization


@pytest.mark.django_db
def test_compile_endpoint_returns_selected_artifacts_with_reference_mode():
    user, organization = _member()
    ruleset = create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.RULESET,
        title="SOLID",
        description="Object-oriented design principles.",
        body="Single responsibility per module.",
        schema={},
    )
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Backend Author",
        role="You write services.",
        instructions="Follow our standards.",
    )
    AgentResourcePin.objects.create(agent=agent, resource_version=ruleset.latest_version)

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.post(
        f"/api/agents/{agent.id}/compile/",
        {"targets": ["claude", "agents", "system"], "canonical": "claude", "referenceMode": True},
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    artifacts = {a["target"]: a for a in payload["artifacts"]}
    assert set(artifacts) == {"claude", "agents", "system"}
    assert artifacts["claude"]["filename"] == "CLAUDE.md"
    assert "Single responsibility per module." in artifacts["claude"]["content"]
    assert "`CLAUDE.md`" in artifacts["agents"]["content"]
    assert "Single responsibility per module." not in artifacts["agents"]["content"]
    assert artifacts["system"]["content"] == payload["compiledPrompt"]

    snapshot = CompiledPromptSnapshot.objects.get(agent=agent)
    assert {a["target"] for a in snapshot.artifacts} == {"claude", "agents", "system"}


@pytest.mark.django_db
def test_compile_endpoint_defaults_targets_when_omitted():
    user, organization = _member("grace")
    agent = Agent.objects.create(
        organization=organization,
        created_by=user,
        title="Plain Agent",
        role="Role.",
        instructions="Instructions.",
    )

    client = APIClient()
    client.force_authenticate(user=user)
    response = client.post(f"/api/agents/{agent.id}/compile/", {}, format="json")

    assert response.status_code == 201
    assert [a["target"] for a in response.json()["artifacts"]] == list(DEFAULT_TARGETS)


@pytest.mark.django_db
def test_export_targets_catalog_endpoint():
    user, _ = _member("cat")
    client = APIClient()
    client.force_authenticate(user=user)
    response = client.get("/api/agents/export-targets/")

    assert response.status_code == 200
    payload = response.json()
    keys = {target["key"] for target in payload["targets"]}
    assert {"claude", "agents", "cursor", "windsurf", "gemini", "copilot", "system"} <= keys
    assert payload["defaultTargets"] == list(DEFAULT_TARGETS)
