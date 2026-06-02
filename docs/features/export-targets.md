# Export Targets

Forge compiles an agent manifest into the configuration file that each AI coding
agent reads, so the same versioned standards can drive any tool — not just one.

## Supported targets

| Key | Tool | File | Format family |
| --- | --- | --- | --- |
| `claude` | Claude Code / claude.ai | `CLAUDE.md` | markdown_memory |
| `agents` | Codex, ChatGPT, and others | `AGENTS.md` | markdown_memory |
| `cursor` | Cursor | `.cursorrules` | rules |
| `windsurf` | Windsurf | `.windsurfrules` | rules |
| `gemini` | Gemini CLI | `GEMINI.md` | markdown_memory |
| `copilot` | GitHub Copilot | `.github/copilot-instructions.md` | markdown_memory |
| `system` | Any orchestration layer | `system-prompt.md` | system_prompt |

The catalog is served by `GET /api/agents/export-targets/` and defined in
`backend/agents/services/export_targets.py`. Add a new target by adding an
`ExportTarget` to the registry; markdown and rules families render from the
structured manifest document, so no compiler changes are needed.

## Compiling

`POST /api/agents/{id}/compile/` accepts:

```json
{ "targets": ["claude", "agents", "system"], "canonical": "claude", "referenceMode": true }
```

All fields are optional. When omitted, the request falls back to the agent's
`compilationSettings.export` and then to the default targets (`claude`,
`agents`). The response returns the portable `compiledPrompt` plus one
`{target, label, filename, content}` artifact per selected target, and the
artifacts are persisted on the `CompiledPromptSnapshot`.

## Single source of truth (reference mode)

When `referenceMode` is `true` and `canonical` names one of the selected file
targets, the non-canonical files are emitted as short pointers that defer to the
canonical file instead of duplicating its content. This mirrors the common
practice of an `AGENTS.md` that simply says "see CLAUDE.md", keeping one
authoritative file while still satisfying tools that look for their own filename.

## Design

Export rendering is a pure transform over a `ManifestDocument` (role,
instructions, and ordered resource sections) and never reparses the system
prompt. The portable system prompt's exact, deterministic format stays owned by
the compiler. Forge stores and renders these files; it does not execute agents or
call tools.
