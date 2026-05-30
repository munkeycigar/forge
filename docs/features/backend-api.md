# Backend API

The Django REST backend provides the v1 Forge API surface for tenancy,
versioned resources, agent manifests, prompt compilation, assisted upgrades, and
AI authoring.

## Current Routes

- `GET /api/health/` returns `{"status": "ok"}` and does not require
  authentication.
- `GET /api/tenancy/context/` returns authenticated membership context.
- `GET/POST /api/library/resources/` lists or creates resources.
- `GET /api/library/resources/{id}/` retrieves one visible resource.
- `GET/POST /api/library/resources/{id}/versions/` lists or creates immutable
  resource versions.
- `GET/POST /api/agents/` lists or creates agent manifests.
- `GET/PATCH /api/agents/{id}/` retrieves or updates an agent manifest.
- `POST /api/agents/{id}/compile/` creates a compiled prompt snapshot.
- `GET /api/agents/{id}/upgrades/` previews outdated pins.
- `POST /api/agents/{id}/upgrades/apply/` applies selected pin upgrades.
- `POST /api/ai/generate-agent/` runs draft-agent generation.
- `POST /api/ai/expand-resource/` runs targeted resource expansion.
- `GET /api/ai/jobs/{id}/` retrieves one visible AI job.

All routes use canonical trailing slashes. `API.md` is the source of truth for
payload examples.

## Local Runtime

Docker Compose starts `backend`, `frontend`, and `db` services. The backend reads
PostgreSQL connection settings from environment variables and serves API routes
under `/api/`.
