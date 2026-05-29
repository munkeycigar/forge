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

Creating a resource immediately creates version `1`. Later edits use the
resource's `versions` endpoint to create the next immutable version; existing
versions are preserved for reproducible agent pins and compiler output.

## Relevant API Routes

- `GET /api/library/resources/`
- `POST /api/library/resources/`
- `GET /api/library/resources/{id}/`
- `GET /api/library/resources/{id}/versions/`
- `POST /api/library/resources/{id}/versions/`

## API Payload Notes

Resource responses include `organization`, optional `team`, `resource_type`,
`title`, `description`, and a nested `latest_version`. Version payloads include
`version_number`, `body`, `schema`, `change_summary`, and `created_at`.

All resource API reads are filtered by the authenticated user's organization
memberships. Cross-tenant resource details and version histories return not
found.
