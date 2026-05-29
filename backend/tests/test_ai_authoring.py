"""Tests for CLI-backed AI authoring jobs."""

import subprocess

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from accounts.models import Membership, Organization
from ai_authoring.models import AiAuthoringJob
from ai_authoring.providers import CliProvider, CliProviderError
from ai_authoring.services import run_expand_resource_job
from library.models import Resource, ResourceVersion
from library.services import create_resource_with_version


def create_member(username: str = "ada"):
    user = User.objects.create_user(username=username, password="password")
    organization = Organization.objects.create(
        name=f"{username.title()} Org",
        slug=f"{username}-org",
    )
    Membership.objects.create(
        user=user,
        organization=organization,
        role=Membership.Role.ADMIN,
    )
    return user, organization


def create_skill_resource(*, user, organization, body: str = "Review correctness."):
    return create_resource_with_version(
        actor=user,
        organization=organization,
        resource_type=Resource.ResourceType.SKILL,
        title="Reviewer",
        description="Reviews code.",
        body=body,
        schema={},
    )


def test_cli_provider_uses_new_session(monkeypatch):
    calls = {}

    def fake_run(command, input, text, capture_output, timeout, start_new_session, check):
        calls["command"] = command
        calls["input"] = input
        calls["start_new_session"] = start_new_session
        return subprocess.CompletedProcess(
            command,
            0,
            stdout='{"title":"Agent","resources":[]}',
            stderr="",
        )

    monkeypatch.setattr(subprocess, "run", fake_run)

    provider = CliProvider(command=["forge-ai"])
    output = provider.run_json_prompt(prompt="Generate an agent.")

    assert calls["command"] == ["forge-ai"]
    assert calls["input"] == "Generate an agent."
    assert calls["start_new_session"] is True
    assert output["title"] == "Agent"


def test_cli_provider_rejects_malformed_json(monkeypatch):
    def fake_run(command, input, text, capture_output, timeout, start_new_session, check):
        return subprocess.CompletedProcess(command, 0, stdout="{not-json", stderr="")

    monkeypatch.setattr(subprocess, "run", fake_run)

    provider = CliProvider(command=["forge-ai"])

    with pytest.raises(CliProviderError, match="malformed JSON"):
        provider.run_json_prompt(prompt="Generate an agent.")


@pytest.mark.django_db
def test_generate_agent_endpoint_creates_ai_job_result(monkeypatch):
    user, organization = create_member()

    class FakeProvider:
        def __init__(self, *, command, timeout_seconds):
            self.command = command
            self.timeout_seconds = timeout_seconds

        def run_json_prompt(self, *, prompt: str) -> dict:
            assert "Forge draft agent" in prompt
            assert "Review pull requests" in prompt
            return {
                "title": "Review Agent",
                "role": "You review code.",
                "instructions": "Focus on correctness and missing tests.",
                "resources": [],
                "canvasLayout": {"nodes": [], "edges": []},
            }

    monkeypatch.setattr("ai_authoring.views.CliProvider", FakeProvider)
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.post(
        "/api/ai/generate-agent/",
        {"organization": str(organization.id), "intent": "Review pull requests"},
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["type"] == "generate_agent"
    assert payload["status"] == "succeeded"
    assert payload["input"] == {"intent": "Review pull requests"}
    assert payload["result"]["title"] == "Review Agent"
    assert payload["error"] is None
    job = AiAuthoringJob.objects.get(id=payload["id"])
    assert job.organization_id == organization.id
    assert job.created_by_id == user.id


@pytest.mark.django_db
def test_expand_resource_endpoint_creates_new_resource_version(monkeypatch):
    user, organization = create_member()
    resource = create_skill_resource(user=user, organization=organization)
    original_version = resource.latest_version

    class FakeProvider:
        def __init__(self, *, command, timeout_seconds):
            self.command = command
            self.timeout_seconds = timeout_seconds

        def run_json_prompt(self, *, prompt: str) -> dict:
            assert "Forge resource expansion" in prompt
            assert "Add testing guidance" in prompt
            return {
                "body": "Review correctness and missing tests.",
                "schema": {},
                "change_summary": "Expand review criteria.",
            }

    monkeypatch.setattr("ai_authoring.views.CliProvider", FakeProvider)
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.post(
        "/api/ai/expand-resource/",
        {"resource": str(resource.id), "instruction": "Add testing guidance."},
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["type"] == "expand_resource"
    assert payload["status"] == "succeeded"
    assert payload["input"] == {
        "resourceId": str(resource.id),
        "instruction": "Add testing guidance.",
    }
    assert payload["result"]["resourceId"] == str(resource.id)
    assert payload["result"]["newVersionNumber"] == 2
    assert ResourceVersion.objects.filter(resource=resource).count() == 2
    original_version.refresh_from_db()
    assert original_version.body == "Review correctness."
    latest = resource.latest_version
    assert latest.id != original_version.id
    assert latest.body == "Review correctness and missing tests."
    assert latest.change_summary == "Expand review criteria."


@pytest.mark.django_db
def test_failed_expand_resource_job_does_not_create_resource_version():
    user, organization = create_member()
    resource = create_skill_resource(user=user, organization=organization)
    original_version = resource.latest_version

    class FailedProvider:
        def run_json_prompt(self, *, prompt: str) -> dict:
            raise CliProviderError("AI provider returned malformed JSON.")

    job = run_expand_resource_job(
        actor=user,
        resource=resource,
        instruction="Add testing guidance.",
        provider=FailedProvider(),
    )

    assert job.status == AiAuthoringJob.Status.FAILED
    assert "malformed JSON" in job.error
    assert ResourceVersion.objects.filter(resource=resource).count() == 1
    original_version.refresh_from_db()
    assert original_version.body == "Review correctness."


@pytest.mark.django_db
def test_malformed_expand_resource_output_does_not_create_resource_version():
    user, organization = create_member()
    resource = create_skill_resource(user=user, organization=organization)

    class MalformedProvider:
        def run_json_prompt(self, *, prompt: str) -> dict:
            return {"schema": {}}

    job = run_expand_resource_job(
        actor=user,
        resource=resource,
        instruction="Add testing guidance.",
        provider=MalformedProvider(),
    )

    assert job.status == AiAuthoringJob.Status.FAILED
    assert ResourceVersion.objects.filter(resource=resource).count() == 1
