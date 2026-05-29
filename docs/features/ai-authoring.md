# AI Authoring

Forge can generate draft agents and proposed resource expansions through
host-authenticated CLI providers.

## User Workflow

Users describe the agent they want or request an expansion for a specific
resource. Forge validates AI output before saving draft manifests or new
resource versions.

## Safety

AI jobs must not mutate existing immutable versions. Failed, malformed, or
timed-out runs return user-visible errors and leave existing data unchanged.

## Relevant API Routes

- `POST /api/ai/generate-agent/`
- `POST /api/ai/expand-resource/`
- `GET /api/ai/jobs/{id}/`
