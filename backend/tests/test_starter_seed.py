"""Tests for the starter-library seed command and AI catalog enrichment."""

import pytest
from django.contrib.auth.models import User
from django.core.management import call_command

from accounts.models import Membership, Organization
from agents.models import Agent
from ai_authoring.models import AiAuthoringJob
from ai_authoring.services import run_generate_agent_job
from library.models import Resource
from library.services import create_resource_with_version


@pytest.mark.django_db
def test_seed_starter_library_is_idempotent_and_creates_template_agents():
    call_command("seed_starter_library", "--user", "seeduser", "--org", "Seed Org", "--allow-prod")

    organization = Organization.objects.get(name="Seed Org")
    user = User.objects.get(username="seeduser")
    assert Membership.objects.filter(user=user, organization=organization).exists()

    rulesets = Resource.objects.filter(organization=organization, resource_type="ruleset").count()
    skills = Resource.objects.filter(organization=organization, resource_type="skill").count()
    assert rulesets >= 9
    assert skills >= 5

    reviewer = Agent.objects.get(organization=organization, title="Frontend Reviewer")
    pinned_titles = {
        pin.resource_version.resource.title for pin in reviewer.resource_pins.all()
    }
    assert "Code Review" in pinned_titles
    assert "Accessibility (a11y)" in pinned_titles
    assert reviewer.compilation_settings["export"]["targets"] == ["claude", "agents", "cursor"]

    resource_count = Resource.objects.filter(organization=organization).count()
    agent_count = Agent.objects.filter(organization=organization).count()

    # Second run reuses everything rather than duplicating it.
    call_command("seed_starter_library", "--user", "seeduser", "--org", "Seed Org", "--allow-prod")
    assert Resource.objects.filter(organization=organization).count() == resource_count
    assert Agent.objects.filter(organization=organization).count() == agent_count


@pytest.mark.django_db
def test_generate_agent_prompt_includes_existing_resource_catalog():
    user = User.objects.create_user(username="ada", password="password")
    organization = Organization.objects.create(name="Ada Org", slug="ada-org")
    Membership.objects.create(user=user, organization=organization, role=Membership.Role.ADMIN)
    create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.RULESET,
        title="SOLID Principles",
        description="Object-oriented design principles.",
        body="Single responsibility per module.",
        schema={},
    )

    captured = {}

    class CapturingProvider:
        def run_json_prompt(self, *, prompt: str) -> dict:
            captured["prompt"] = prompt
            return {"title": "Agent", "role": "Role.", "instructions": "Do work.", "resources": []}

    job = run_generate_agent_job(
        actor=user,
        organization=organization,
        intent="An agent that follows our standards.",
        provider=CapturingProvider(),
    )

    assert job.status == AiAuthoringJob.Status.SUCCEEDED
    assert "Forge draft agent" in captured["prompt"]
    assert "SOLID Principles" in captured["prompt"]
    assert "pins" in captured["prompt"]
