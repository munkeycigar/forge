# Testing Agent Context

## Test Runner

- Backend: `cd backend && python -m pytest`
- Frontend build check: `cd frontend && npm run build`

## Test Locations

- Backend tests go in `backend/tests/`.
- Frontend component tests go beside components as `*.test.tsx` when added.

## Coverage Targets

- Tenant filtering must have explicit cross-organization denial tests.
- Resource version tests must prove old versions are not mutated.
- Agent manifest tests must prove pins reference exact version IDs.
- Compiler tests must prove deterministic output from pinned versions.
- Upgrade tests must prove upgrades mutate agent pins only.
- AI provider tests must verify `start_new_session=True`, timeout handling, and
  malformed JSON handling.

## Regression Expectations

Every bug fix needs a failing test first. Prefer tests that exercise real
services and API behavior over mocks. Use mocks only where external CLI
execution, network calls, or time control make them unavoidable.
