# QA Agent Context

## How to Start the App

- Backend and database: `docker compose up backend db`
- Full stack: `docker compose up --build`
- Backend system check: `cd backend && python manage.py check`
- Backend tests: `cd backend && python -m pytest`
- Frontend build: `cd frontend && npm run build`

## Routes to Test

- `/api/health/`
- `/api/tenancy/context/`
- `/api/library/resources/`
- `/api/agents/`
- `/api/agents/{id}/compile/`
- `/api/agents/{id}/upgrades/`
- `/api/ai/generate-agent/`
- `/api/ai/expand-resource/`
- `/builder`

## Test Credentials

Create users through Django admin or fixtures until a dedicated onboarding flow
exists.

## Known Exclusions

- `/admin/` requires a Django superuser.
- AI authoring depends on a host-authenticated CLI command configured by
  `AI_CLI_COMMAND`.
- Forge does not execute compiled agents or their tool schemas in v1.
- The current builder UI does not yet wire manifest save, resource pinning,
  compile preview, automatic upgrade fetching, or upgrade apply actions.

## QA Focus

Verify tenant isolation, immutable version behavior, deterministic compiler
output, assisted upgrade flows, and visible errors for malformed AI output.
