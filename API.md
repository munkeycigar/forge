# API - Forge

Canonical API surface contract for Forge. Agents must read this before changing
endpoints, payloads, auth, errors, or anything a caller depends on. Keep this in
sync with implementation and `ARCHITECTURE.md`.

## Overview

Forge exposes a Django REST API under `/api/` for tenancy context, versioned
library resources, agent manifests, prompt compilation, assisted upgrades, and
AI authoring jobs. The Next.js builder is the primary consumer. All route paths
use canonical trailing slashes.

## Authentication

`GET /api/health/` is public. All other v1 API routes require an authenticated
user once auth is implemented.

Tenant-owned responses must be scoped to the acting user's organization
membership and optional team permissions. Cross-tenant reads, writes,
compilation, upgrade actions, and AI jobs must be rejected before serialization
or mutation.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health/` | Health check |
| GET | `/api/tenancy/context/` | Current user organization/team context |
| GET/POST | `/api/library/resources/` | List or create resources |
| GET | `/api/library/resources/{id}/` | Retrieve a resource |
| GET/POST | `/api/library/resources/{id}/versions/` | List or create resource versions |
| GET/POST | `/api/agents/` | List or create agents |
| GET/PATCH | `/api/agents/{id}/` | Retrieve or update an agent manifest |
| POST | `/api/agents/{id}/compile/` | Compile a pinned manifest |
| GET | `/api/agents/{id}/upgrades/` | List outdated pinned references |
| POST | `/api/agents/{id}/upgrades/apply/` | Apply selected pin upgrades |
| POST | `/api/ai/generate-agent/` | Start draft-agent generation |
| POST | `/api/ai/expand-resource/` | Start targeted resource expansion |
| GET | `/api/ai/jobs/{id}/` | Read AI job status |

## Request / Response Shapes

IDs are UUID strings unless an implementation task explicitly documents a
different generated identifier.

### Health Check

`GET /api/health/` returns:

```json
{
  "status": "ok"
}
```

### Tenancy Context

```json
{
  "memberships": [
    {
      "id": "uuid",
      "organization": { "id": "uuid", "name": "Acme", "slug": "acme" },
      "team": { "id": "uuid", "name": "Platform", "slug": "platform" },
      "role": "owner"
    },
    {
      "id": "uuid",
      "organization": { "id": "uuid", "name": "Acme", "slug": "acme" },
      "team": null,
      "role": "viewer"
    }
  ]
}
```

`role` is one of `owner`, `admin`, `editor`, or `viewer`.

### Resource

```json
{
  "id": "uuid",
  "organization": "uuid",
  "team": "uuid-or-null",
  "resource_type": "skill",
  "title": "Test Authoring",
  "description": "Writes focused regression tests",
  "latest_version": {
    "id": "uuid",
    "version_number": 1,
    "body": "Always write focused tests first.",
    "schema": {},
    "change_summary": "Initial version",
    "created_at": "2026-05-29T00:00:00Z"
  },
  "created_at": "2026-05-29T00:00:00Z",
  "updated_at": "2026-05-29T00:00:00Z"
}
```

`resource_type` is one of `skill`, `ruleset`, or `tool`.
`POST /api/library/resources/` accepts the resource fields plus `body` and
`schema` for the initial immutable version.

### Resource Version

```json
{
  "id": "uuid",
  "version_number": 3,
  "body": "Long-form instructions or schema notes",
  "schema": {},
  "change_summary": "Add stricter TDD guidance",
  "created_at": "2026-05-29T00:00:00Z"
}
```

Resource versions are immutable after creation.
`POST /api/library/resources/{id}/versions/` accepts `body`, `schema`, and
`change_summary`, then creates the next version number without mutating prior
versions.

### Agent Manifest

```json
{
  "id": "uuid",
  "organizationId": "uuid",
  "teamId": "uuid-or-null",
  "name": "Software Development Agent",
  "role": "You are a senior software engineer...",
  "instructions": "Follow the team's engineering standards.",
  "pins": [
    {
      "id": "uuid",
      "resourceId": "uuid",
      "resourceVersionId": "uuid",
      "resourceType": "skill",
      "sortOrder": 0
    }
  ],
  "canvas": {
    "nodes": [],
    "edges": []
  },
  "compilationSettings": {
    "includeToolSchemas": true
  },
  "createdAt": "2026-05-29T00:00:00Z",
  "updatedAt": "2026-05-29T00:00:00Z"
}
```

`POST /api/agents/` accepts the same manifest shape without read-only timestamp
fields. Each pin must include `resourceVersionId`; `sortOrder` is optional and
defaults to `0`. `PATCH /api/agents/{id}/` updates manifest fields and replaces
the full pin set when `pins` is present.

### Compile Response

`POST /api/agents/{id}/compile/` creates a persisted compiled prompt snapshot
and returns:

```json
{
  "agentId": "uuid",
  "compiledPrompt": "portable system prompt",
  "sourceVersionIds": ["uuid"],
  "compiledAt": "2026-05-29T00:00:00Z"
}
```

### Upgrade Reference

```json
{
  "pinId": "uuid",
  "resourceId": "uuid",
  "currentVersionId": "uuid",
  "latestVersionId": "uuid",
  "resourceName": "Test Authoring",
  "resourceType": "skill",
  "diff": {
    "fromVersion": 1,
    "toVersion": 3,
    "summary": "Human-readable change summary",
    "unifiedDiff": "--- v1\n+++ v3\n@@ ...\n"
  }
}
```

`POST /api/agents/{id}/upgrades/apply/` accepts selected pin upgrades. Each
target version must be a newer version of the same resource as the current pin:

```json
{
  "upgrades": [
    { "pinId": "uuid", "targetVersionId": "uuid" }
  ]
}
```

It returns the updated pins:

```json
{
  "pins": [
    {
      "id": "uuid",
      "resourceId": "uuid",
      "resourceVersionId": "uuid",
      "resourceType": "skill",
      "sortOrder": 0
    }
  ]
}
```

### AI Job

```json
{
  "id": "uuid",
  "type": "generate_agent",
  "status": "succeeded",
  "input": {},
  "result": null,
  "error": null,
  "createdAt": "2026-05-29T00:00:00Z",
  "updatedAt": "2026-05-29T00:00:00Z"
}
```

`type` is one of `generate_agent` or `expand_resource`. `status` is one of
`queued`, `running`, `succeeded`, or `failed`.

`POST /api/ai/generate-agent/` accepts:

```json
{
  "organization": "uuid",
  "intent": "Review pull requests for correctness and missing tests."
}
```

It calls the configured host-authenticated CLI provider and returns a completed
AI job. On success, `result` contains the validated draft-agent JSON returned by
the provider, including string `title`, `role`, and `instructions` fields plus a
`resources` list.

`POST /api/ai/expand-resource/` accepts:

```json
{
  "resource": "uuid",
  "instruction": "Add test-review guidance."
}
```

It calls the configured CLI provider and, only after validating provider output,
creates a new immutable `ResourceVersion`. On success, `result` contains:

```json
{
  "resourceId": "uuid",
  "newVersionId": "uuid",
  "newVersionNumber": 2
}
```

Provider failures, timeouts, malformed JSON, or generated output missing required
fields create a failed job with `result: null` and do not mutate existing
resource versions.

## Error Model

Errors use a consistent JSON envelope:

```json
{
  "error": {
    "code": "forbidden",
    "message": "You do not have access to this resource.",
    "details": {}
  }
}
```

Status-code conventions:

- `400` - invalid payload or malformed generated output
- `401` - authentication required
- `403` - authenticated but not authorized for tenant/resource scope
- `404` - resource not found or not visible to the acting user
- `409` - version conflict, stale upgrade target, or immutable-version mutation
- `422` - structurally valid request that cannot be compiled or applied
- `500` - unexpected server error

## Webhooks / Events

No outbound webhooks are planned for v1.

## Rate Limits

Rate limits are not finalized. AI authoring endpoints should be treated as the
first candidates for per-user and per-organization throttling once implementation
lands.

## Versioning

The initial API has no URL version prefix beyond `/api/`. Breaking changes must
be documented here before they are implemented. Resource versioning is a product
feature and is separate from API versioning.

## Examples

Compile an agent:

```http
POST /api/agents/00000000-0000-0000-0000-000000000001/compile/
Content-Type: application/json

{}
```

Create a new resource version:

```http
POST /api/library/resources/00000000-0000-0000-0000-000000000002/versions/
Content-Type: application/json

{
  "body": "Updated instructions",
  "schema": {},
  "change_summary": "Clarify testing expectations."
}
```
