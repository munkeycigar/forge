# AI Authoring

Forge can generate draft agents and proposed resource expansions through
host-authenticated CLI providers.

## User Workflow

Users describe the agent they want or request an expansion for a specific
resource. Forge validates AI output before saving draft-agent job results or new
resource versions.

The builder's AI tab has separate draft-agent and resource-expansion modes,
submits to the AI authoring endpoints, and surfaces the latest job status or
request error. A successful draft is rendered in the panel with its proposed
pins and new resources, and **Save as agent** creates any new resources (reusing
existing catalog entries by title) and then the agent. A successful expansion
refreshes the library so the new version appears.

`POST /api/ai/generate-agent/` accepts an organization ID and intent. The prompt
includes the organization's existing resource catalog so drafts prefer reusing
resources through `pins` (exact titles) over reinventing prose, and may propose
new `resources`. It returns an AI job whose successful result contains
draft-agent JSON from the configured CLI provider.

`POST /api/ai/expand-resource/` accepts a resource ID and instruction. It
returns an AI job and, on success, creates a new immutable resource version with
the proposed expanded body.

## Safety

AI jobs must not mutate existing immutable versions. Failed, malformed, or
timed-out runs return user-visible errors and leave existing data unchanged.

The backend invokes the configured CLI with `start_new_session=True` so Django
development-server signal handlers cannot interfere with subprocess output.
Jobs run synchronously in the current v1 implementation and persist the final
`succeeded` or `failed` state before the API response is returned.

## Configuration

- `AI_CLI_COMMAND`: command line for a host-authenticated provider, split with
  shell-style quoting.
- `AI_CLI_TIMEOUT_SECONDS`: subprocess timeout in seconds. Defaults to `90`.

## Relevant API Routes

- `POST /api/ai/generate-agent/`
- `POST /api/ai/expand-resource/`
- `GET /api/ai/jobs/{id}/`
