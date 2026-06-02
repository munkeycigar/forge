"""Deterministic compiler for pinned agent manifests."""

from dataclasses import dataclass
import json
from uuid import UUID

from core.permissions import user_can_access_org

from agents.services.export_targets import (
    ManifestDocument,
    ResourceSection,
    render_artifacts,
)


class CompilePermissionError(PermissionError):
    pass


class CompileManifestError(ValueError):
    pass


@dataclass(frozen=True)
class CompileResult:
    prompt: str
    source_version_ids: list[UUID]
    manifest_snapshot: dict


@dataclass(frozen=True)
class CompileExport:
    prompt: str
    source_version_ids: list[UUID]
    manifest_snapshot: dict
    artifacts: list[dict]


@dataclass(frozen=True)
class _BuiltManifest:
    prompt: str
    source_version_ids: list[UUID]
    manifest_snapshot: dict
    document: ManifestDocument


def _build_manifest(agent) -> _BuiltManifest:
    """Resolve pinned versions into the portable system prompt and a document model.

    The system-prompt format is intentionally owned here and must stay stable;
    downstream export targets render from the structured ``document`` instead.
    """

    pins = agent.resource_pins.select_related("resource_version__resource").order_by(
        "sort_order",
        "resource_version__resource__resource_type",
        "resource_version__resource__title",
        "resource_version_id",
        "id",
    )
    include_tool_schemas = agent.compilation_settings.get("includeToolSchemas", True)
    lines = [
        "# Agent",
        f"Name: {agent.title}",
        "",
        "# Role",
        agent.role.strip(),
        "",
        "# Instructions",
        agent.instructions.strip(),
        "",
        "# Attached Resources",
    ]
    source_version_ids: list[UUID] = []
    sections: list[ResourceSection] = []
    snapshot = {
        "agentId": str(agent.id),
        "organizationId": str(agent.organization_id),
        "teamId": str(agent.team_id) if agent.team_id else None,
        "name": agent.title,
        "role": agent.role,
        "instructions": agent.instructions,
        "canvas": agent.canvas_layout,
        "compilationSettings": agent.compilation_settings,
        "pins": [],
    }

    for index, pin in enumerate(pins, start=1):
        version = pin.resource_version
        resource = version.resource
        if resource.organization_id != agent.organization_id:
            raise CompileManifestError("Pinned resource version is outside the agent organization.")
        source_version_ids.append(version.id)
        lines.extend(
            [
                "",
                f"## {index}. {resource.resource_type.title()}: {resource.title}",
                f"Version: {version.version_number}",
            ]
        )
        if resource.description.strip():
            lines.extend(["Description:", resource.description.strip()])
        if version.body.strip():
            lines.extend(["Content:", version.body.strip()])
        if include_tool_schemas and version.schema:
            lines.extend(["Schema:", "```json", _stable_json(version.schema), "```"])
        sections.append(
            ResourceSection(
                index=index,
                resource_type=resource.resource_type,
                title=resource.title,
                description=resource.description,
                version_number=version.version_number,
                body=version.body,
                schema=version.schema,
            )
        )
        snapshot["pins"].append(
            {
                "id": str(pin.id),
                "resourceId": str(resource.id),
                "resourceVersionId": str(version.id),
                "resourceType": resource.resource_type,
                "versionNumber": version.version_number,
                "sortOrder": pin.sort_order,
            }
        )

    prompt = "\n".join(lines).strip() + "\n"
    document = ManifestDocument(
        name=agent.title,
        role=agent.role,
        instructions=agent.instructions,
        sections=tuple(sections),
        include_tool_schemas=include_tool_schemas,
    )
    return _BuiltManifest(
        prompt=prompt,
        source_version_ids=source_version_ids,
        manifest_snapshot=snapshot,
        document=document,
    )


def compile_agent_prompt(*, agent, actor) -> CompileResult:
    if not user_can_access_org(actor, agent.organization):
        raise CompilePermissionError("User cannot compile this agent.")

    built = _build_manifest(agent)
    return CompileResult(
        prompt=built.prompt,
        source_version_ids=built.source_version_ids,
        manifest_snapshot=built.manifest_snapshot,
    )


def compile_agent_export(
    *,
    agent,
    actor,
    target_keys: list[str] | None = None,
    canonical: str | None = None,
    reference_mode: bool = False,
) -> CompileExport:
    """Compile an agent and render the selected downstream export artifacts."""

    if not user_can_access_org(actor, agent.organization):
        raise CompilePermissionError("User cannot compile this agent.")

    built = _build_manifest(agent)
    artifacts = render_artifacts(
        built.document,
        system_prompt=built.prompt,
        target_keys=target_keys,
        canonical=canonical,
        reference_mode=reference_mode,
    )
    return CompileExport(
        prompt=built.prompt,
        source_version_ids=built.source_version_ids,
        manifest_snapshot=built.manifest_snapshot,
        artifacts=artifacts,
    )


def _stable_json(value: dict) -> str:
    return json.dumps(value, indent=2, sort_keys=True)
