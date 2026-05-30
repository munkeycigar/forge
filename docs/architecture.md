# Forge Architecture

Forge is split into a Django REST backend, a Next.js frontend, and PostgreSQL
persistence. The backend owns product invariants and the frontend owns the
builder experience.

## Backend

Django owns tenancy, authorization, versioned resources, agent manifests, prompt
compilation, assisted upgrades, and AI authoring jobs. Permission checks happen
before reads, writes, compilation, upgrade actions, and AI generation.

The backend scaffold lives in `backend/` as a Django 5 project named `forge`
with shared `core` utilities and an `accounts` app for organizations, teams, and
memberships. It uses Django REST Framework, PostgreSQL settings driven by
environment variables, a public `/api/health/` endpoint, and an authenticated
`/api/tenancy/context/` endpoint for membership context.

The `library` app stores skills, rulesets, and tool schemas as tenant-owned
resources. Each resource has a stable UUID identity and creates immutable
`ResourceVersion` rows for initial content and later edits.

The `agents` app stores agent manifests, exact `ResourceVersion` pins, and
compiled prompt snapshots. Its compiler resolves only saved pins, orders them
deterministically, and records the source version IDs used for each snapshot.

The `ai_authoring` app stores AI job records and shells out to configured local
CLI providers. It validates provider JSON before saving draft-agent results or
creating proposed resource versions.

Service logic belongs in service modules so serializers and views stay thin.
Every service that touches tenant-owned data receives the acting user and rejects
cross-tenant operations at the source.

## Frontend

Next.js owns the builder experience: resource library, canvas, side-panel editor,
upgrade panels, and AI authoring entry points. The canvas shows structure; the
side panel handles long-form text and JSON schema editing.

Frontend API calls use canonical trailing-slash URLs under `/api/` to avoid
proxy and Django redirect chains.

The current `/builder` route is a first usable inspection surface. It fetches
resources and agents, renders a searchable library, displays saved or fallback
canvas graph data, shows manifest fields read-only in the side panel, and lets
users submit AI draft/expansion requests. Upgrade rows can be displayed from
builder state; automatic upgrade fetching and apply actions are still pending.

## Data Flow

Users create or edit library resources. Each edit creates a new immutable
version. Agents store pinned references to exact versions. The compiler resolves
those pinned versions into a deterministic system prompt. Upgrade flows compare
old and new versions and update agent pins only after explicit user action.

## AI Authoring

AI authoring endpoints create jobs that call host-authenticated CLIs through
Django subprocesses. Calls must use `start_new_session=True`. CLI output is
parsed and validated into structured resources and manifests before anything is
saved.

Set `AI_CLI_COMMAND` to the local authenticated CLI invocation and
`AI_CLI_TIMEOUT_SECONDS` to control subprocess timeouts.

## Documentation

Human-facing docs live under `docs/`. Agent-facing contracts live in
`ARCHITECTURE.md`, `API.md`, and `CLAUDE*.md` files at the repository root.
