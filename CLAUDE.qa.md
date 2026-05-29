# QA Agent Context

## How to Start the App

- Full stack: `docker compose up --build`
- Backend only: `docker compose up backend db`
- Backend tests: `cd backend && python -m pytest`
- Frontend build: `cd frontend && npm run build`

## Routes to Test

- `/api/health/`
- `/api/tenancy/context/`
- `/api/library/resources/`
- `/api/agents/`
- `/builder`

## Test Credentials

Create users through Django admin or fixtures until a dedicated onboarding flow
exists.

## Known Exclusions

- `/admin/` requires a Django superuser.
- AI authoring depends on a host-authenticated CLI configured by
  `AI_CLI_COMMAND`.
- Forge does not execute compiled agents or their tool schemas in v1.

## QA Focus

Verify tenant isolation, immutable version behavior, deterministic compiler
output, assisted upgrade flows, and visible errors for malformed AI output.
