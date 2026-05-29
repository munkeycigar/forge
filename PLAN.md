# Plan - Initialize Docs And Agent Context

## Goal
Create Forge's human-facing documentation structure and project-specific agent context files for future implementation tasks.

## Checklist
- [x] Confirm the approved Forge design and Task 1 requirements.
- [x] Create the `docs/features/` structure and human-facing docs.
- [x] Update root `ARCHITECTURE.md` and `API.md` with concrete Forge contracts.
- [x] Replace the root `CLAUDE.md` context and add role-specific `CLAUDE.*.md` files.
- [x] Run integration checks against related docs/context requirements.
- [x] Verify required files exist and contain the expected contracts.
- [x] Append a handoff note.
- [ ] Commit the changes once Git can create `.git/index.lock`.

## Blocker

Git cannot currently stage or commit because it cannot create `.git/index.lock`:

```text
fatal: Unable to create '.git/index.lock': Operation not permitted
```

`.git/index.lock` is not present. This appears to be repository metadata write
permission/sandboxing rather than a stale lock file.

## Out of scope
- Backend, frontend, database, and Docker scaffolding from later implementation tasks.
- Runtime API implementation for the documented routes.
- UI construction, authentication flows, AI provider integration, and test-suite scaffolding.

---

# Plan - Scaffold Django Backend

## Goal
Create a working Django REST backend scaffold with PostgreSQL settings, Docker Compose services, and a tested public `/api/health/` endpoint.

## Checklist
- [x] Confirm backend scaffold requirements from Task 2 and current repo state.
- [x] Write the health endpoint test before production backend code and capture the red-run blocker.
- [x] Add backend dependency configuration and Django project entrypoints.
- [x] Add Django settings, URL routing, and the public health endpoint.
- [x] Update Dockerfile and Docker Compose with backend and PostgreSQL services.
- [x] Update human-facing docs and changelog for the backend scaffold.
- [x] Run integration checks for related features and API/docs drift.
- [x] Run available verification and record why Django/pytest acceptance checks are blocked locally.
- [x] Append a `HANDOFF.md` section for this task.
- [x] Attempt to commit the backend scaffold and record the Git metadata blocker.

## Out of scope
- Tenant models, membership filtering, and `/api/tenancy/context/`.
- Library resources, agent manifests, prompt compilation, upgrades, and AI authoring.
- Frontend routes, API clients, and builder UI.
- Production deployment hardening beyond local Docker Compose scaffolding.

## Verification Notes

- Red test attempt: `python -m pytest tests/test_health.py -q` from `backend/`
  failed before collecting tests because this host has no `python` executable on
  `PATH`.
- Dependency setup attempt: a temporary Python 3.12 virtualenv in `/private/tmp`
  could not install `.[dev]` because network access is restricted and Django,
  DRF, pytest, and pytest-django are not available locally.
- Acceptance command attempts: `python manage.py check` and
  `python -m pytest tests/test_health.py -q` both fail immediately because this
  host has no `python` executable on `PATH`.
- Python 3.12 fallback attempts: `/opt/homebrew/bin/python3 manage.py check`
  fails with `ModuleNotFoundError: No module named 'django'`, and
  `/opt/homebrew/bin/python3 -m pytest tests/test_health.py -q` fails with
  `No module named pytest`.
- Docker verification attempt: `docker compose build backend` cannot connect to
  the Docker daemon socket from this sandbox.
- Static checks passed: Python syntax compilation for backend files, TOML parse
  for `backend/pyproject.toml`, `docker compose config --services`, and
  `git diff --check`.
- Commit attempt: `git add ... && git commit -m "feat: scaffold django backend"`
  fails because Git cannot create `.git/index.lock` (`Operation not permitted`).
