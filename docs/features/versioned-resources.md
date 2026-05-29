# Versioned Resources

Skills, rulesets, and tools use the same versioned resource model. A resource
has a stable identity, while every content edit creates a new immutable version.

## Resource Types

- Skill: long-form reusable behavior instructions.
- Ruleset: shared standards and guardrails.
- Tool: schema-only definition with a name, description, and parameter JSON schema.

## User Workflow

Users create a resource, edit it to create versions, browse version history, and
pin exact versions to agents.

## Relevant API Routes

- `GET /api/library/resources/`
- `POST /api/library/resources/`
- `GET /api/library/resources/{id}/`
- `GET /api/library/resources/{id}/versions/`
- `POST /api/library/resources/{id}/versions/`
