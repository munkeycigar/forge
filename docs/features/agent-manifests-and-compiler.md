# Agent Manifests And Compiler

An agent manifest stores role text, instructions, pinned resource versions,
canvas layout metadata, and compilation settings.

## Manifest Storage

Agents belong to an organization and can optionally belong to a team. Each pin
references one exact resource version and can include a sort order for prompt
assembly. Saved manifests also preserve canvas layout and compilation settings
so the builder can round-trip the user's structure.

## Compilation

The compiler resolves pinned versions in deterministic order and returns a
portable system prompt. It also renders the manifest into the selected downstream
export targets (CLAUDE.md, AGENTS.md, Cursor, and so on — see
`export-targets.md`). It records a compiled prompt snapshot containing the
prompt, source version IDs, source manifest metadata, and the rendered artifacts.
The compile API returns the agent ID, compiled prompt, source version IDs,
per-target artifacts, and compile time. Missing, deleted, inaccessible, or
unauthorized pins return explicit errors.

## User Workflow

Users assemble agents from versioned skills, rulesets, and tools. They compile
the manifest to preview or export the resulting system prompt without executing
the agent.

## Relevant API Routes

- `GET /api/agents/`
- `POST /api/agents/`
- `GET /api/agents/{id}/`
- `PATCH /api/agents/{id}/`
- `POST /api/agents/{id}/compile/`

`POST /api/agents/` accepts `organizationId`, optional `teamId`, `name`, `role`,
`instructions`, `pins`, `canvas`, and `compilationSettings`. `POST
/api/agents/{id}/compile/` creates a new compiled prompt snapshot.
