# Agent Manifests And Compiler

An agent manifest stores role text, instructions, pinned resource versions,
canvas layout metadata, and compilation settings.

## Compilation

The compiler resolves pinned versions in deterministic order and returns a
portable system prompt. Missing, deleted, inaccessible, or unauthorized pins
return explicit errors.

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
