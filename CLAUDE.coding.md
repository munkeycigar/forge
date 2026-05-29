# Coding Agent Context

## Routing & Registration Rules

- Every Django app route must be registered in `backend/forge/urls.py`.
- Every API endpoint that reads tenant-owned data must filter by the acting
  user's organization membership.
- Every frontend builder route must live under `frontend/src/app/`.
- Frontend API calls must use canonical trailing-slash URLs under `/api/`.

## File Naming & Structure

- Django service logic belongs in `services.py` or `services/*.py`; serializers
  and views should stay thin.
- Frontend shared API types belong in `frontend/src/lib/api/types.ts`.
- Builder components belong under `frontend/src/components/`.
- MUI theme configuration belongs in `frontend/src/styles/theme.ts`.

## Common Pitfalls

- Resource versions are immutable after creation.
- Agent pins must reference exact version IDs.
- CLI subprocesses in Django must use `start_new_session=True`.
- Forge compiles prompts but does not execute generated agents.
- Tool resources are schemas, not executable integrations.

## Verification

- Backend changes require `cd backend && python -m pytest` once the backend
  exists.
- Frontend changes require `cd frontend && npm run build` once the frontend
  exists.
- Documentation-only changes should be verified with file presence and content
  checks against the task acceptance criteria.
