"""Service functions for CLI-backed draft-agent and resource authoring jobs."""

from ai_authoring.models import AiAuthoringJob
from ai_authoring.providers import CliProvider, CliProviderError
from core.permissions import user_can_access_org
from library.models import Resource
from library.services import create_resource_version


class AiAuthoringPermissionError(PermissionError):
    pass


class AiAuthoringOutputError(ValueError):
    pass


def run_generate_agent_job(
    *,
    actor,
    organization,
    intent: str,
    provider: CliProvider,
) -> AiAuthoringJob:
    if not user_can_access_org(actor, organization):
        raise AiAuthoringPermissionError("User cannot generate in this organization.")

    job = AiAuthoringJob.objects.create(
        organization=organization,
        created_by=actor,
        job_type=AiAuthoringJob.JobType.GENERATE_AGENT,
        status=AiAuthoringJob.Status.QUEUED,
        input={"intent": intent},
    )
    job.status = AiAuthoringJob.Status.RUNNING
    job.save(update_fields=["status", "updated_at"])

    try:
        catalog = _organization_resource_catalog(organization)
        result = provider.run_json_prompt(prompt=_generate_agent_prompt(intent, catalog))
        _validate_generate_agent_output(result)
    except (CliProviderError, AiAuthoringOutputError) as exc:
        _mark_failed(job, exc)
        return job

    job.status = AiAuthoringJob.Status.SUCCEEDED
    job.result = result
    job.error = None
    job.save(update_fields=["status", "result", "error", "updated_at"])
    return job


def run_expand_resource_job(
    *,
    actor,
    resource,
    instruction: str,
    provider: CliProvider,
) -> AiAuthoringJob:
    if not user_can_access_org(actor, resource.organization):
        raise AiAuthoringPermissionError("User cannot expand this resource.")

    current_version = resource.latest_version
    job = AiAuthoringJob.objects.create(
        organization=resource.organization,
        created_by=actor,
        job_type=AiAuthoringJob.JobType.EXPAND_RESOURCE,
        status=AiAuthoringJob.Status.QUEUED,
        input={"resourceId": str(resource.id), "instruction": instruction},
    )
    job.status = AiAuthoringJob.Status.RUNNING
    job.save(update_fields=["status", "updated_at"])

    try:
        result = provider.run_json_prompt(
            prompt=_expand_resource_prompt(resource, current_version, instruction)
        )
        body, schema, change_summary = _validate_expand_resource_output(result)
        new_version = create_resource_version(
            actor=actor,
            resource=resource,
            body=body,
            schema=schema,
            change_summary=change_summary,
        )
    except (CliProviderError, AiAuthoringOutputError) as exc:
        _mark_failed(job, exc)
        return job

    job.status = AiAuthoringJob.Status.SUCCEEDED
    job.result = {
        "resourceId": str(resource.id),
        "newVersionId": str(new_version.id),
        "newVersionNumber": new_version.version_number,
    }
    job.error = None
    job.save(update_fields=["status", "result", "error", "updated_at"])
    return job


def _mark_failed(job: AiAuthoringJob, exc: Exception) -> None:
    job.status = AiAuthoringJob.Status.FAILED
    job.error = str(exc)
    job.result = None
    job.save(update_fields=["status", "error", "result", "updated_at"])


def _validate_generate_agent_output(output: dict) -> None:
    required_string_fields = ["title", "role", "instructions"]
    missing = [
        field for field in required_string_fields if not isinstance(output.get(field), str)
    ]
    if missing:
        raise AiAuthoringOutputError(
            "AI provider output must include string fields: " + ", ".join(missing)
        )
    resources = output.get("resources", [])
    if not isinstance(resources, list):
        raise AiAuthoringOutputError("AI provider output field resources must be a list.")
    pins = output.get("pins", [])
    if not isinstance(pins, list):
        raise AiAuthoringOutputError("AI provider output field pins must be a list.")


def _validate_expand_resource_output(output: dict) -> tuple[str, dict, str]:
    body = output.get("body")
    if not isinstance(body, str):
        raise AiAuthoringOutputError("AI provider output must include a string body.")

    schema = output.get("schema", {})
    if schema is None:
        schema = {}
    if not isinstance(schema, dict):
        raise AiAuthoringOutputError("AI provider output field schema must be an object.")

    change_summary = output.get("change_summary", "AI expansion")
    if not isinstance(change_summary, str):
        raise AiAuthoringOutputError(
            "AI provider output field change_summary must be a string."
        )
    return body, schema, change_summary


def _organization_resource_catalog(organization) -> list[str]:
    """Human-readable catalog of an org's existing resources for prompt context."""

    lines = []
    for resource in Resource.objects.filter(organization=organization).order_by(
        "resource_type", "title"
    ):
        summary = resource.description.strip().splitlines()[0] if resource.description.strip() else ""
        entry = f"- [{resource.resource_type}] {resource.title}"
        if summary:
            entry += f": {summary}"
        lines.append(entry)
    return lines


def _generate_agent_prompt(intent: str, catalog: list[str]) -> str:
    catalog_block = "\n".join(catalog) if catalog else "(none yet)"
    return (
        "Return JSON for a Forge draft agent with string keys title, role, and "
        "instructions; array key pins of EXACT existing resource titles (chosen "
        "from the catalog below) to reuse; array key resources of NEW resources "
        "to create, each an object with string keys type (skill, ruleset, or "
        "tool), title, and body; and object key canvasLayout. Prefer reusing "
        "existing resources through pins; only add to resources when a needed "
        "standard or skill is missing from the catalog. Do not include markdown "
        "fences.\n\n"
        f"Existing resources catalog:\n{catalog_block}\n\n"
        f"User intent:\n{intent}"
    )


def _expand_resource_prompt(resource, current_version, instruction: str) -> str:
    return (
        "Return JSON for a Forge resource expansion with string keys body and "
        "change_summary, and object key schema. Do not include markdown fences.\n\n"
        f"Resource type: {resource.resource_type}\n"
        f"Title: {resource.title}\n"
        f"Current body:\n{current_version.body if current_version else ''}\n\n"
        f"User instruction:\n{instruction}"
    )
