"""Export-target registry and renderers for compiled agent manifests.

A compiled manifest is rendered into one or more downstream agent-config
artifacts. Each AI coding agent reads guidance from a different file:

- Claude Code reads ``CLAUDE.md``
- Codex / ChatGPT and the broader ecosystem read ``AGENTS.md``
- Cursor reads ``.cursorrules``
- Windsurf reads ``.windsurfrules``
- Gemini CLI reads ``GEMINI.md``
- GitHub Copilot reads ``.github/copilot-instructions.md``

Forge lets a user pick which agents a manifest targets and emits the matching
files. When several file targets are selected, an optional "reference" mode
keeps one canonical file (e.g. ``CLAUDE.md``) authoritative and reduces the
others to a short pointer that defers to it, mirroring the common practice of
an ``AGENTS.md`` that simply says "see CLAUDE.md".

These are pure functions with no Django imports so they can be unit tested in
isolation and evolve independently of persistence concerns.
"""

from __future__ import annotations

from dataclasses import dataclass
import json


@dataclass(frozen=True)
class ResourceSection:
    """One pinned resource version, resolved into renderable content."""

    index: int
    resource_type: str
    title: str
    description: str
    version_number: int
    body: str
    schema: dict


@dataclass(frozen=True)
class ManifestDocument:
    """Structured, format-agnostic view of a compiled agent manifest."""

    name: str
    role: str
    instructions: str
    sections: tuple[ResourceSection, ...]
    include_tool_schemas: bool


@dataclass(frozen=True)
class ExportTarget:
    """Metadata describing one downstream agent-config artifact."""

    key: str
    label: str
    filename: str
    description: str
    family: str  # "markdown_memory" | "rules" | "system_prompt"
    supports_reference: bool


# Registry of supported export targets, keyed by stable identifier. The order
# here is the order surfaced to the UI.
EXPORT_TARGETS: dict[str, ExportTarget] = {
    "claude": ExportTarget(
        key="claude",
        label="Claude Code (CLAUDE.md)",
        filename="CLAUDE.md",
        description="Memory file read by Claude Code and claude.ai.",
        family="markdown_memory",
        supports_reference=True,
    ),
    "agents": ExportTarget(
        key="agents",
        label="Codex & ChatGPT (AGENTS.md)",
        filename="AGENTS.md",
        description="Open AGENTS.md convention used by Codex, ChatGPT, and many others.",
        family="markdown_memory",
        supports_reference=True,
    ),
    "cursor": ExportTarget(
        key="cursor",
        label="Cursor (.cursorrules)",
        filename=".cursorrules",
        description="Project rules file read by the Cursor editor.",
        family="rules",
        supports_reference=True,
    ),
    "windsurf": ExportTarget(
        key="windsurf",
        label="Windsurf (.windsurfrules)",
        filename=".windsurfrules",
        description="Project rules file read by the Windsurf editor.",
        family="rules",
        supports_reference=True,
    ),
    "gemini": ExportTarget(
        key="gemini",
        label="Gemini CLI (GEMINI.md)",
        filename="GEMINI.md",
        description="Memory file read by the Gemini CLI.",
        family="markdown_memory",
        supports_reference=True,
    ),
    "copilot": ExportTarget(
        key="copilot",
        label="GitHub Copilot",
        filename=".github/copilot-instructions.md",
        description="Custom instructions read by GitHub Copilot.",
        family="markdown_memory",
        supports_reference=True,
    ),
    "system": ExportTarget(
        key="system",
        label="Portable system prompt",
        filename="system-prompt.md",
        description="Generic role + instructions + resources prompt for any orchestration layer.",
        family="system_prompt",
        supports_reference=False,
    ),
}

# Default targets when a caller does not specify any.
DEFAULT_TARGETS: tuple[str, ...] = ("claude", "agents")

_MEMORY_INTRO = (
    "This file defines an AI coding agent for this project. "
    "Read it in full and follow every standard and instruction below."
)
_RULES_INTRO = (
    "These rules define how an AI agent must work in this project. "
    "Follow all of them."
)


def list_export_targets() -> list[dict]:
    """Serializable catalog of targets for the builder UI."""

    return [
        {
            "key": target.key,
            "label": target.label,
            "filename": target.filename,
            "description": target.description,
            "family": target.family,
            "supportsReference": target.supports_reference,
        }
        for target in EXPORT_TARGETS.values()
    ]


def _resource_block(section: ResourceSection, include_tool_schemas: bool) -> list[str]:
    lines = [f"## {section.resource_type.title()}: {section.title}", f"_Version {section.version_number}_", ""]
    if section.description.strip():
        lines += [section.description.strip(), ""]
    if section.body.strip():
        lines += [section.body.strip(), ""]
    if include_tool_schemas and section.schema:
        lines += ["```json", json.dumps(section.schema, indent=2, sort_keys=True), "```", ""]
    return lines


def _render_markdown(document: ManifestDocument, *, intro: str) -> str:
    lines = [f"# {document.name}", "", intro, ""]
    if document.role.strip():
        lines += ["## Role", document.role.strip(), ""]
    if document.instructions.strip():
        lines += ["## Operating Instructions", document.instructions.strip(), ""]
    if document.sections:
        lines += ["## Standards & Capabilities", ""]
        for section in document.sections:
            lines += _resource_block(section, document.include_tool_schemas)
    return "\n".join(lines).rstrip() + "\n"


def _render_reference(document: ManifestDocument, canonical: ExportTarget) -> str:
    return (
        f"# {document.name}\n\n"
        f"This project's AI agent guidance is maintained in `{canonical.filename}`.\n\n"
        f"Read `{canonical.filename}` and follow it as the single source of truth "
        f"for role, standards, and instructions.\n"
    )


def _dedupe(keys: list[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for key in keys:
        if key in EXPORT_TARGETS and key not in seen:
            seen.add(key)
            ordered.append(key)
    return ordered


def render_artifacts(
    document: ManifestDocument,
    *,
    system_prompt: str,
    target_keys: list[str] | None,
    canonical: str | None = None,
    reference_mode: bool = False,
) -> list[dict]:
    """Render the requested export targets into ``{target, filename, content}`` artifacts.

    The portable system prompt is supplied by the compiler so its exact,
    deterministic format stays owned in one place.
    """

    ordered = _dedupe(list(target_keys or [])) or list(DEFAULT_TARGETS)
    canonical_target = EXPORT_TARGETS.get(canonical) if canonical else None
    use_reference = bool(
        reference_mode
        and canonical_target is not None
        and canonical in ordered
        and canonical_target.supports_reference
    )

    artifacts: list[dict] = []
    for key in ordered:
        target = EXPORT_TARGETS[key]
        if target.family == "system_prompt":
            content = system_prompt
        elif use_reference and key != canonical and target.supports_reference:
            content = _render_reference(document, canonical_target)
        elif target.family == "markdown_memory":
            content = _render_markdown(document, intro=_MEMORY_INTRO)
        elif target.family == "rules":
            content = _render_markdown(document, intro=_RULES_INTRO)
        else:  # pragma: no cover - defensive default
            content = system_prompt
        artifacts.append(
            {
                "target": key,
                "label": target.label,
                "filename": target.filename,
                "content": content,
            }
        )
    return artifacts
