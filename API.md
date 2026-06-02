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

`GET /api/health/` and the auth endpoints below are public. All other v1 API
routes require an authenticated user through Django REST Framework session or
basic authentication.

Browser clients sign in via `POST /api/auth/login/`, which establishes a Django
session. `GET /api/auth/me/` returns the current user (or `401`) and sets the
CSRF cookie; session-authenticated writes must send the `X-CSRFToken` header
read from that cookie. A logged-in user with no membership is given a personal
organization on login so the builder always has an active organization.

Tenant-owned responses must be scoped to the acting user's organization
membership and optional team permissions. Cross-tenant reads, writes,
compilation, upgrade actions, and AI jobs must be rejected before serialization
or mutation.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health/` | Health check |
| POST | `/api/auth/login/` | Sign in and start a session |
| POST | `/api/auth/logout/` | End the session |
| GET | `/api/auth/me/` | Current user + memberships; sets CSRF cookie |
| GET | `/api/tenancy/context/` | Current user organization/team context |
| GET/POST | `/api/library/resources/` | List or create resources |
| GET | `/api/library/resources/{id}/` | Retrieve a resource |
| GET/POST | `/api/library/resources/{id}/versions/` | List or create resource versions |
| GET/POST | `/api/agents/` | List or create agents |
| GET/PATCH | `/api/agents/{id}/` | Retrieve or update an agent manifest |
| GET | `/api/agents/export-targets/` | List supported downstream export targets |
| POST | `/api/agents/{id}/compile/` | Compile a pinned manifest into export artifacts |
| GET | `/api/agents/{id}/upgrades/` | List outdated pinned references |
| POST | `/api/agents/{id}/upgrades/apply/` | Apply selected pin upgrades |
| POST | `/api/ai/generate-agent/` | Start draft-agent generation |
| POST | `/api/ai/expand-resource/` | Start targeted resource expansion |
| GET | `/api/ai/jobs/{id}/` | Read AI job status |

## Request / Response Shapes

IDs are UUID strings unless an implementation task explicitly documents a
different generated identifier.

### GET `/api/health/`

Health check.

Response `200`:

```json
{
  "status": "ok"
}
```

### POST `/api/auth/login/`

Validates credentials, starts a Django session, and ensures the user has at
least one organization membership.

Request:

```json
{ "username": "forge", "password": "forge" }
```

Response `200`:

```json
{
  "user": { "id": 1, "username": "forge", "email": "forge@example.com" },
  "memberships": [
    { "id": "uuid", "organization": { "id": "uuid", "name": "Forge Demo", "slug": "forge-demo" }, "team": null, "role": "owner" }
  ]
}
```

Invalid credentials return `400` with `{ "detail": "Invalid username or password." }`.

### GET `/api/auth/me/`

Returns the current user and memberships, and sets the CSRF cookie. Responds
`401` with `{ "detail": "Authentication required." }` when unauthenticated. The
response body matches `POST /api/auth/login/`.

### POST `/api/auth/logout/`

Ends the session. Response `204` with no body.

### GET `/api/tenancy/context/`

Returns organization and team memberships for the authenticated user.

Response `200`:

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

### GET `/api/library/resources/`

Lists resources visible through the authenticated user's organization
memberships.

Response `200`:

```json
[
  {
    "id": "uuid",
    "organization": "uuid",
    "team": null,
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
]
```

### POST `/api/library/resources/`

Creates a tenant-owned resource and its initial immutable version.

Request:

```json
{
  "organization": "uuid",
  "team": null,
  "resource_type": "skill",
  "title": "Test Authoring",
  "description": "Writes focused regression tests",
  "body": "Always write focused tests first.",
  "schema": {}
}
```

Response `201`:

```json
{
  "id": "uuid",
  "organization": "uuid",
  "team": null,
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

### GET `/api/library/resources/{id}/`

Retrieves one visible resource.

Response `200`: the same resource object returned by
`GET /api/library/resources/`. Cross-tenant resources return `404`.

### GET `/api/library/resources/{id}/versions/`

Lists immutable versions for one visible resource, newest first.

Response `200`:

```json
[
  {
    "id": "uuid",
    "version_number": 2,
    "body": "Always write focused tests first, then implement.",
    "schema": {},
    "change_summary": "Clarify testing order",
    "created_at": "2026-05-29T00:00:00Z"
  },
  {
    "id": "uuid",
    "version_number": 1,
    "body": "Always write focused tests first.",
    "schema": {},
    "change_summary": "Initial version",
    "created_at": "2026-05-29T00:00:00Z"
  }
]
```

### POST `/api/library/resources/{id}/versions/`

Creates the next immutable version without mutating prior versions.

Request:

```json
{
  "body": "Always write focused tests first, then implement.",
  "schema": {},
  "change_summary": "Clarify testing order"
}
```

Response `201`:

```json
{
  "id": "uuid",
  "version_number": 2,
  "body": "Always write focused tests first, then implement.",
  "schema": {},
  "change_summary": "Clarify testing order",
  "created_at": "2026-05-29T00:00:00Z"
}
```

### GET `/api/agents/`

Lists visible agent manifests.

Response `200`:

```json
[
  {
    "id": "uuid",
    "organizationId": "uuid",
    "teamId": null,
    "name": "Software Development Agent",
    "role": "You are a senior software engineer.",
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
]
```

### POST `/api/agents/`

Creates an agent manifest and optional exact resource-version pins.

Request:

```json
{
  "organizationId": "uuid",
  "teamId": null,
  "name": "Software Development Agent",
  "role": "You are a senior software engineer.",
  "instructions": "Follow the team's engineering standards.",
  "pins": [
    {
      "resourceVersionId": "uuid",
      "sortOrder": 0
    }
  ],
  "canvas": {
    "nodes": [],
    "edges": []
  },
  "compilationSettings": {
    "includeToolSchemas": true
  }
}
```

Response `201`:

```json
{
  "id": "uuid",
  "organizationId": "uuid",
  "teamId": null,
  "name": "Software Development Agent",
  "role": "You are a senior software engineer.",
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

Each submitted pin must include `resourceVersionId`; `sortOrder` is optional and
defaults to `0`.

### GET `/api/agents/{id}/`

Retrieves one visible agent manifest.

Response `200`: the same agent object returned by `GET /api/agents/`.
Cross-tenant agents return `404`.

### PATCH `/api/agents/{id}/`

Updates manifest fields. If `pins` is present, the full pin set is replaced.

Request:

```json
{
  "name": "Review Agent",
  "instructions": "Focus on correctness and missing tests.",
  "pins": [
    {
      "resourceVersionId": "uuid",
      "sortOrder": 0
    }
  ]
}
```

Response `200`: the updated agent object.

### GET `/api/agents/export-targets/`

Lists the downstream agent-config formats a manifest can be exported to. The
builder uses this catalog to render export options.

Response `200`:

```json
{
  "targets": [
    {
      "key": "claude",
      "label": "Claude Code (CLAUDE.md)",
      "filename": "CLAUDE.md",
      "description": "Memory file read by Claude Code and claude.ai.",
      "family": "markdown_memory",
      "supportsReference": true
    },
    {
      "key": "agents",
      "label": "Codex & ChatGPT (AGENTS.md)",
      "filename": "AGENTS.md",
      "description": "Open AGENTS.md convention used by Codex, ChatGPT, and many others.",
      "family": "markdown_memory",
      "supportsReference": true
    }
  ],
  "defaultTargets": ["claude", "agents"]
}
```

Targets also include `cursor` (`.cursorrules`), `windsurf` (`.windsurfrules`),
`gemini` (`GEMINI.md`), `copilot` (`.github/copilot-instructions.md`), and
`system` (a portable system prompt). `family` is one of `markdown_memory`,
`rules`, or `system_prompt`.

### POST `/api/agents/{id}/compile/`

Compiles the agent using pinned resource versions and renders the selected
downstream export targets. The backend persists a compiled prompt snapshot with
the source manifest metadata and the rendered artifacts; the API response
returns the portable prompt, source version IDs, and per-target artifacts.

Request (all fields optional; falls back to `compilationSettings.export`, then
to the default targets):

```json
{
  "targets": ["claude", "agents", "system"],
  "canonical": "claude",
  "referenceMode": true
}
```

`targets` is a list of export target keys. When `referenceMode` is `true` and
`canonical` names one of the selected file targets, the non-canonical files are
emitted as short pointers that defer to the canonical file (e.g. `AGENTS.md`
references `CLAUDE.md`) instead of duplicating its content.

Response `201`:

```json
{
  "agentId": "uuid",
  "compiledPrompt": "# Agent\nName: Review Agent\n\n# Role\nYou review code.\n",
  "sourceVersionIds": ["uuid"],
  "artifacts": [
    {
      "target": "claude",
      "label": "Claude Code (CLAUDE.md)",
      "filename": "CLAUDE.md",
      "content": "# Review Agent\n\n## Role\nYou review code.\n"
    },
    {
      "target": "agents",
      "label": "Codex & ChatGPT (AGENTS.md)",
      "filename": "AGENTS.md",
      "content": "# Review Agent\n\nThis project's AI agent guidance is maintained in `CLAUDE.md`.\n"
    }
  ],
  "compiledAt": "2026-05-29T00:00:00Z"
}
```

`compiledPrompt` is always the portable system prompt regardless of selected
targets. `artifacts` contains one `{target, label, filename, content}` entry per
selected export target.

### GET `/api/agents/{id}/upgrades/`

Lists outdated pinned references for one visible agent.

Response `200`:

```json
[
  {
    "pinId": "uuid",
    "resourceId": "uuid",
    "currentVersionId": "uuid",
    "latestVersionId": "uuid",
    "resourceName": "Test Authoring",
    "resourceType": "skill",
    "diff": {
      "fromVersion": 1,
      "toVersion": 2,
      "summary": "Clarify testing order",
      "unifiedDiff": "--- v1\n+++ v2\n@@ -1 +1 @@\n-Always write focused tests first.\n+Always write focused tests first, then implement.\n"
    }
  }
]
```

### POST `/api/agents/{id}/upgrades/apply/`

Applies selected pin upgrades. Each target version must be a newer version of
the same resource as the current pin.

Request:

```json
{
  "upgrades": [
    { "pinId": "uuid", "targetVersionId": "uuid" }
  ]
}
```

Response `200`:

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

### POST `/api/ai/generate-agent/`

Runs the configured host-authenticated CLI provider for draft-agent generation
and records the synchronous job result.

Request:

```json
{
  "organization": "uuid",
  "intent": "Review pull requests for correctness and missing tests."
}
```

Response `201`:

```json
{
  "id": "uuid",
  "type": "generate_agent",
  "status": "succeeded",
  "input": {
    "intent": "Review pull requests for correctness and missing tests."
  },
  "result": {
    "title": "Review Agent",
    "role": "You review code.",
    "instructions": "Focus on correctness and missing tests.",
    "resources": []
  },
  "error": null,
  "createdAt": "2026-05-29T00:00:00Z",
  "updatedAt": "2026-05-29T00:00:00Z"
}
```

`result` contains the validated draft-agent JSON returned by the provider,
including string `title`, `role`, and `instructions` fields plus a `resources`
list.

### POST `/api/ai/expand-resource/`

Runs the configured CLI provider for targeted resource expansion. On success,
the backend creates a new immutable resource version.

Request:

```json
{
  "resource": "uuid",
  "instruction": "Add test-review guidance."
}
```

Response `201`:

```json
{
  "id": "uuid",
  "type": "expand_resource",
  "status": "succeeded",
  "input": {
    "resourceId": "uuid",
    "instruction": "Add test-review guidance."
  },
  "result": {
    "resourceId": "uuid",
    "newVersionId": "uuid",
    "newVersionNumber": 2
  },
  "error": null,
  "createdAt": "2026-05-29T00:00:00Z",
  "updatedAt": "2026-05-29T00:00:00Z"
}
```

Provider failures, timeouts, malformed JSON, or generated output missing required
fields create a failed job with `result: null` and do not mutate existing
resource versions.

### GET `/api/ai/jobs/{id}/`

Retrieves one visible AI authoring job.

Response `200`:

```json
{
  "id": "uuid",
  "type": "generate_agent",
  "status": "succeeded",
  "input": {
    "intent": "Review pull requests for correctness and missing tests."
  },
  "result": {
    "title": "Review Agent",
    "role": "You review code.",
    "instructions": "Focus on correctness and missing tests.",
    "resources": []
  },
  "error": null,
  "createdAt": "2026-05-29T00:00:00Z",
  "updatedAt": "2026-05-29T00:00:00Z"
}
```

`type` is one of `generate_agent` or `expand_resource`. `status` is one of
`queued`, `running`, `succeeded`, or `failed`.

## Error Model

Errors use Django REST Framework response shapes. Field validation errors return
field-keyed lists, object validation errors may return `non_field_errors`, and
permission/authentication errors return `detail`.

```json
{
  "organizationId": ["User cannot access this organization."]
}
```

```json
{
  "detail": "User cannot upgrade this agent."
}
```

Status-code conventions:

- `400` - invalid payload or malformed generated output
- `401` - authentication required
- `403` - authenticated but not authorized for tenant/resource scope
- `404` - resource not found or not visible to the acting user
- `409` - stale or non-newer upgrade target
- `500` - unexpected server error

## Webhooks / Events

No outbound webhooks are planned for v1.

## Rate Limits

Rate limits are not finalized. AI authoring endpoints should be treated as the
first candidates for per-user and per-organization throttling when production
hardening lands.

## Versioning

The initial API has no URL version prefix beyond `/api/`. Breaking changes must
be documented here before they are implemented. Resource versioning is a product
feature and is separate from API versioning.
