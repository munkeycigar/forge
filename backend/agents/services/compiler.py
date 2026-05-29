"""Deterministic compiler for pinned agent manifests."""

from dataclasses import dataclass
import json
from uuid import UUID

from core.permissions import user_can_access_org


class CompilePermissionError(PermissionError):
    pass


class CompileManifestError(ValueError):
    pass


@dataclass(frozen=True)
class CompileResult:
    prompt: str
    source_version_ids: list[UUID]
    manifest_snapshot: dict


def compile_agent_prompt(*, agent, actor) -> CompileResult:
    if not user_can_access_org(actor, agent.organization):
        raise CompilePermissionError("User cannot compile this agent.")

    pins = (
        agent.resource_pins.select_related("resource_version__resource")
        .order_by(
            "sort_order",
            "resource_version__resource__resource_type",
            "resource_version__resource__title",
            "resource_version_id",
            "id",
        )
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
    source_version_ids = []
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
    return CompileResult(
        prompt=prompt,
        source_version_ids=source_version_ids,
        manifest_snapshot=snapshot,
    )


def _stable_json(value: dict) -> str:
    return json.dumps(value, indent=2, sort_keys=True)
