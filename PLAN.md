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

---

# Plan - Implement Multi-Tenant Foundation

## Goal
Add organization, team, and membership models with tenant context API responses and access helpers for cross-organization authorization checks.

## Checklist
- [x] Confirm Task 3 tenancy requirements against the current backend scaffold.
- [x] Write tenancy tests before production code and capture the red-run result.
- [x] Add shared timestamp model and tenant access helpers.
- [x] Add accounts app models, serializers, and tenancy context view.
- [x] Register the accounts app and `/api/tenancy/context/` route.
- [x] Update API and human-facing docs for the implemented tenancy response shape.
- [x] Run integration checks for tenant-related model/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the tenancy foundation once Git metadata writes are available.

## Out of scope
- Full authentication UI or signup/login flows beyond using Django's existing authenticated user model.
- Resource, agent, compiler, upgrade, and AI authoring tenant enforcement in later tasks.
- Frontend tenant selector or builder context wiring.
- Database seed data, organization invitations, or membership management endpoints.

## Verification Notes

- Red test command before implementation: `cd backend && python -m pytest tests/test_tenancy.py -q`
  failed because this host has no `python` executable on `PATH`.
- Python 3 fallback before implementation: `cd backend && python3 -m pytest tests/test_tenancy.py -q`
  failed because `pytest` is not installed for Python 3.12.
- Static syntax check passed: `cd backend && python3 -m compileall -q .`.
- TOML parse check passed for `backend/pyproject.toml`.
- Whitespace check passed: `git diff --check`.
- Runtime Django checks are blocked locally because `python3 manage.py check`,
  `python3 manage.py makemigrations accounts --check --dry-run`, and
  `python3 manage.py migrate --plan` all fail with
  `ModuleNotFoundError: No module named 'django'`.
- Commit attempt: `git add ... && git commit -m "feat: add multi-tenant foundation"`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Implement Versioned Resource Library

## Goal
Add tenant-scoped immutable versioning APIs for skills, rulesets, and tool schemas.

## Checklist
- [x] Confirm Task 4 requirements against the existing tenancy foundation.
- [x] Write resource library tests before production code and capture the red-run result.
- [x] Add the library app models, migration, and service-layer creation/versioning logic.
- [x] Add tenant-filtered serializers, viewset actions, and API route registration.
- [x] Update package/app registration for the new `library` app.
- [x] Update API and human-facing docs for implemented resource payloads and routes.
- [x] Run integration checks for related model/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the versioned resource library once Git metadata writes are available.

## Out of scope
- Agent manifests, resource pins, prompt compilation, assisted upgrades, and AI authoring.
- Frontend resource library UI, side-panel editing, or API client types.
- Resource update/delete endpoints beyond the listed DRF route surface and
  immutable version creation.
- Role-based write restrictions beyond current authenticated membership-based tenant access.

## Verification Notes

- Red test command before implementation: `cd backend && python -m pytest tests/test_library_resources.py -q`
  failed because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback before implementation: `cd backend && python3 -m pytest tests/test_library_resources.py -q`
  failed because system Python has no `pytest` module installed.
- Minimal red import check before implementation: `cd backend && PYTHONPATH=. python3 -c 'import library'`
  failed with `ModuleNotFoundError: No module named 'library'`.
- Acceptance test command after implementation: `cd backend && python -m pytest tests/test_library_resources.py tests/test_tenancy.py -q`
  is blocked because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback after implementation is blocked because system Python
  has no `pytest` module installed.
- Runtime Django checks are blocked locally because `/opt/homebrew/bin/python3 manage.py check`
  and `/opt/homebrew/bin/python3 manage.py makemigrations library --check --dry-run`
  both fail with `ModuleNotFoundError: No module named 'django'`.
- Static syntax check passed with a writable bytecode cache:
  `cd backend && PYTHONPYCACHEPREFIX=/private/tmp/forge-pycache /opt/homebrew/bin/python3 -m compileall -q .`.
- TOML parse check passed for `backend/pyproject.toml`.
- Whitespace check passed: `git diff --check`.
- Commit attempt: `git add ... && git commit -m "feat: add versioned resource library"`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Implement Agent Manifests And Compiler

## Goal
Add tenant-scoped agent manifests with exact resource-version pins and deterministic compiled prompt snapshots.

## Checklist
- [x] Confirm Task 5 requirements against the existing tenancy and resource library implementation.
- [x] Write agent compiler/API tests before production code and capture the red-run result.
- [x] Add the `agents` app models, migration, and exact pin storage.
- [x] Add a deterministic compiler service that resolves pinned resource versions and builds snapshot metadata.
- [x] Add serializers, tenant-filtered agent routes, and the compile endpoint.
- [x] Register the `agents` app and `/api/agents/` routes.
- [x] Update API and human-facing docs for implemented manifest/compiler behavior.
- [x] Run integration checks for related model/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the manifests and compiler implementation.

## Out of scope
- Assisted upgrade detection and upgrade mutation endpoints from Task 6.
- AI authoring jobs, CLI provider integration, and generated agent drafts.
- Frontend builder UI, API client types, and canvas interactions.
- Agent execution or tool invocation; Forge only stores manifests and compiles prompts.

## Verification Notes

- Red test command before implementation: `cd backend && python -m pytest tests/test_agent_compiler.py -q`
  failed because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback before implementation: `cd backend && python3 -m pytest tests/test_agent_compiler.py -q`
  failed because system Python has no `pytest` module installed.
- Minimal red import check before implementation: `cd backend && PYTHONPATH=. python3 -c 'import agents'`
  failed with `ModuleNotFoundError: No module named 'agents'`.
- Added regression coverage for exact pinned version compilation, manifest API
  persistence, compile snapshot creation, and rejecting organization updates
  that would leave existing pins cross-tenant.
- Acceptance test command after implementation: `cd backend && python -m pytest tests/test_agent_compiler.py tests/test_library_resources.py tests/test_tenancy.py -q`
  is blocked because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback after implementation is blocked because system Python
  has no `pytest` module installed.
- Runtime Django checks are blocked locally because `python3 manage.py check`
  and `python3 manage.py makemigrations agents --check --dry-run` both fail with
  `ModuleNotFoundError: No module named 'django'`.
- Static syntax check passed with a writable bytecode cache:
  `cd backend && PYTHONPYCACHEPREFIX=/private/tmp/forge-pycache /opt/homebrew/bin/python3 -m compileall -q .`.
- TOML parse check passed for `backend/pyproject.toml` using `/opt/homebrew/bin/python3`.
- Minimal package import check passed: `cd backend && PYTHONPATH=. python3 -c 'import agents'`.
- Whitespace check passed: `git diff --check`.
- Integration search completed with `rg -n "Agent|agents|CompiledPrompt|resource_pins|compile" backend docs ARCHITECTURE.md API.md`;
  no additional implemented feature needed to display or react to agent records in this slice.
- Commit attempt: `git add API.md ARCHITECTURE.md HANDOFF.md PLAN.md backend/pyproject.toml backend/forge/settings.py backend/forge/urls.py backend/agents backend/tests/test_agent_compiler.py docs/CHANGELOG.md docs/architecture.md docs/features/agent-manifests-and-compiler.md`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Implement Assisted Upgrades API

## Goal
Add tenant-scoped assisted upgrade detection, diff previews, and explicit agent pin upgrade operations.

## Checklist
- [x] Confirm Task 6 requirements against the existing agent pin and resource version implementation.
- [x] Write assisted upgrade tests before production code and capture the red-run result.
- [x] Add the upgrade service for outdated detection, diff previews, and pin-only mutations.
- [x] Add upgrade serializers and `GET`/`POST` agent upgrade endpoints.
- [x] Update API and human-facing docs for the implemented upgrade payloads and routes.
- [x] Run integration checks for related agent/resource/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the assisted upgrades implementation.

## Out of scope
- Frontend upgrade panel UI, Redux state, or API client wiring.
- AI authoring jobs and generated resource/version proposals.
- Agent execution or automatic resource propagation.
- Role-based write restrictions beyond current authenticated membership checks.

## Verification Notes

- Red test command before implementation: `cd backend && python -m pytest tests/test_assisted_upgrades.py -q`
  failed because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback before implementation: `cd backend && python3 -m pytest tests/test_assisted_upgrades.py -q`
  failed because system Python has no `pytest` module installed.
- Minimal red import check before implementation:
  `cd backend && PYTHONPATH=. python3 - <<'PY' ... import agents.services.upgrades ... PY`
  failed with `ModuleNotFoundError: No module named 'agents.services.upgrades'`.
- Acceptance test command after implementation: `cd backend && python -m pytest tests/test_assisted_upgrades.py tests/test_agent_compiler.py -q`
  is blocked because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback after implementation is blocked because system Python
  has no `pytest` module installed.
- Runtime Django checks are blocked locally because `python3 manage.py check`
  and `python3 manage.py makemigrations agents --check --dry-run` both fail with
  `ModuleNotFoundError: No module named 'django'`.
- Static syntax check passed with a writable bytecode cache:
  `cd backend && PYTHONPYCACHEPREFIX=/private/tmp/forge-pycache /opt/homebrew/bin/python3 -m compileall -q .`.
- Whitespace check passed: `git diff --check`.
- Integration search completed with
  `rg -n "assisted|upgrades|Upgrade|AgentResourcePin|ResourceVersion|pinId|targetVersionId|unifiedDiff" backend API.md ARCHITECTURE.md docs implementation-plans/2026-05-29-forge-v1.md`;
  the upgrade flow only mutates `AgentResourcePin.resource_version`, and the
  existing compiler continues to resolve the updated exact pin.
- Commit attempt: `git add API.md PLAN.md HANDOFF.md backend/agents/services/upgrades.py backend/agents/serializers.py backend/agents/views.py backend/tests/test_assisted_upgrades.py docs/features/assisted-upgrades.md docs/CHANGELOG.md && git commit -m "feat: add assisted resource upgrades"`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Implement CLI-Backed AI Authoring

## Goal
Add tenant-scoped AI authoring jobs that call configured host-authenticated CLI providers for draft-agent generation and resource expansion.

## Checklist
- [x] Confirm Task 7 requirements against the existing agent/resource/versioning implementation.
- [x] Write AI authoring provider, service, and endpoint tests before production code and capture the red-run result.
- [x] Add the `ai_authoring` app model and migration for UUID-backed job records.
- [x] Add the CLI provider with `start_new_session=True` and structured JSON error handling.
- [x] Add services that persist generate-agent job results and create new resource versions only after valid expand-resource output.
- [x] Add serializers, tenant-filtered API views, settings, and URL registration.
- [x] Update API and human-facing docs for the implemented AI authoring payloads and configuration.
- [x] Run integration checks for related agent/resource/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the AI authoring implementation if Git metadata writes are available.

## Out of scope
- Frontend AI authoring panels, Redux state, and API client wiring.
- Asynchronous worker queues or background job processing beyond synchronous job execution in the request.
- Agent execution, tool invocation, or automatic publishing of generated draft agents.
- Organization-specific LLM credentials; this task uses host-authenticated CLI commands only.

## Verification Notes

- Red test command before implementation: `cd backend && python -m pytest tests/test_ai_authoring.py -q`
  failed because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback before implementation: `cd backend && python3 -m pytest tests/test_ai_authoring.py -q`
  failed because system Python has no `pytest` module installed.
- Minimal red import check before implementation: `cd backend && PYTHONPATH=. python3 -c 'import ai_authoring'`
  failed with `ModuleNotFoundError: No module named 'ai_authoring'`.
- Acceptance test command after implementation: `cd backend && python -m pytest tests/test_ai_authoring.py tests/test_assisted_upgrades.py -q`
  is blocked because this host has no `python` executable on `PATH`.
- Python 3 pytest fallback after implementation is blocked because system Python
  has no `pytest` module installed.
- Runtime Django checks are blocked locally because `python3 manage.py check`
  and `python3 manage.py makemigrations ai_authoring --check --dry-run` both fail
  with `ModuleNotFoundError: No module named 'django'`.
- Static syntax check passed with a writable bytecode cache:
  `cd backend && PYTHONPYCACHEPREFIX=/private/tmp/forge-pycache python3 -m compileall -q .`.
- Provider-specific manual check passed: `cd backend && PYTHONPATH=. python3 - <<'PY' ...`
  verified `CliProvider` passes `start_new_session=True` to `subprocess.run`
  and raises `CliProviderError` for malformed JSON.
- TOML parse check passed for `backend/pyproject.toml` using `/opt/homebrew/bin/python3`.
- Line-length scan passed for touched Python files.
- Whitespace check passed: `git diff --check`.
- Integration search completed with
  `rg -n "ai_authoring|AiAuthoring|generate-agent|expand-resource|AI_CLI|ai/jobs|AI authoring|ResourceVersion|create_resource_version" backend API.md ARCHITECTURE.md docs implementation-plans/2026-05-29-forge-v1.md`;
  generated resource versions reuse the existing immutable resource-version path,
  and no other implemented feature needs to react to AI jobs in this backend-only slice.
- Commit attempt: `git add API.md ARCHITECTURE.md PLAN.md HANDOFF.md backend/pyproject.toml backend/forge/settings.py backend/forge/urls.py backend/ai_authoring backend/tests/test_ai_authoring.py docs/README.md docs/architecture.md docs/features/ai-authoring.md docs/CHANGELOG.md && git commit -m "feat: add cli-backed ai authoring"`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Scaffold Frontend App And API State

## Goal
Create the Next.js frontend scaffold with a `/builder` shell, MUI theme, typed trailing-slash API client, Redux builder state, and Docker Compose frontend service.

## Checklist
- [x] Confirm Task 8 frontend scaffold requirements against the backend API contract and current serializers.
- [x] Create frontend package, TypeScript, Next, and Vitest configuration needed to run tests.
- [x] Write failing frontend tests for canonical API URL emission and builder slice state loading.
- [x] Implement typed API types/client and Redux builder store to satisfy the tests.
- [x] Add the MUI theme, app providers, root redirect, and `/builder` scaffold shell.
- [x] Add the frontend service to Docker Compose.
- [x] Update human-facing docs and changelog for the frontend scaffold.
- [x] Run integration checks for related frontend/API references.
- [x] Run available verification and record any dependency or sandbox blockers.
- [x] Append a `HANDOFF.md` section for this task.
- [ ] Commit the frontend scaffold if Git metadata writes are available.

## Out of scope
- Full resource library, React Flow canvas, side-panel editor, upgrade panel, and AI authoring panel UI.
- Authentication screens or organization/team switching UI.
- Backend API changes or changes to request/response payload contracts.
- Production deployment hardening beyond local Docker Compose service wiring.

## Verification Notes

- Red dependency-free API test before implementation: `cd frontend && node --test src/lib/api/client.node.test.ts`
  failed with `ERR_MODULE_NOT_FOUND` for `frontend/src/lib/api/client.ts`, confirming
  the canonical API client behavior was not implemented yet.
- Package-level red test run before implementation: `cd frontend && npm test`
  failed because `vitest` was not installed in this workspace.
- Dependency install attempt: `cd frontend && npm install` produced no output and
  remained open without creating `node_modules/` or `package-lock.json`; process
  listing and `pkill` are blocked by sandbox permissions, so the session could
  not be terminated from this environment.
- Green dependency-free API test after implementation: `cd frontend && node --test src/lib/api/client.node.test.ts`
  passed with 2 tests.
- Full frontend test command after implementation: `cd frontend && npm test`
  passed with 2 test files and 4 tests after adding ignored local symlinks to a
  compatible cached sibling `node_modules` toolchain. No dependency files are
  committed.
- Frontend build command after implementation: `cd frontend && npm run build`
  passed; Next.js reported `/builder` as a static route.
- Browser smoke test is blocked because the sandbox rejects local TCP listeners:
  `next dev -H 0.0.0.0 -p 3000` and `next dev -H 127.0.0.1 -p 3000`
  both fail with `listen EPERM`.
- Compose service check passed: `docker compose config --services` returned
  `db`, `backend`, and `frontend`.
- Whitespace check passed: `git diff --check`.
- Integration search completed with
  `rg -n "/api/(library/resources|agents)|toApiUrl|loadBuilderData|ForgeShell|/builder|frontend" frontend docs API.md ARCHITECTURE.md docker-compose.yml`;
  the frontend scaffold consumes existing resource and agent list endpoints and
  no backend API surface changes were needed.
- Commit attempt:
  `git add .gitignore PLAN.md HANDOFF.md docker-compose.yml docs/README.md docs/features/builder-ui.md docs/CHANGELOG.md frontend/... && git commit -m "feat: scaffold forge frontend"`
  failed because Git cannot create `.git/index.lock` (`Operation not permitted`);
  `.git/index.lock` is not present.

---

# Plan - Full-Stack Bring-Up And First Verified Baseline

## Goal
Establish the first committed baseline proving the backend, frontend, Docker runtime, and builder smoke path run end to end.

## Checklist
- [x] Confirm runtime/tooling state, dependency manifests, and the current Git metadata blocker.
- [ ] Install backend dependencies in a Python 3.12 environment and run `python manage.py check`, `python manage.py makemigrations --check --dry-run`, `python manage.py migrate`, and `python -m pytest`.
- [ ] If backend failures appear, identify root cause, add or use a failing test that reproduces the behavior, fix the source, and rerun backend verification.
- [ ] Run a clean frontend dependency install and `npm run build`.
- [ ] If frontend failures appear, identify root cause, add or use a failing test/build reproduction, fix the source, and rerun frontend verification.
- [ ] Run `docker compose up --build` for db, backend, and frontend.
- [ ] Smoke-test `/api/health/`, `/api/tenancy/context/`, `/api/library/resources/`, `/api/agents/`, and `/builder` against the running stack, including builder input interactivity.
- [x] Run integration checks for related backend/frontend display or reaction gaps.
- [x] Update `docs/CHANGELOG.md` and any reality-drift docs (`PROJECT_STATUS.md` or `docs/architecture.md` if needed).
- [x] Append `HANDOFF.md` with exact verification evidence and known residual issues.
- [ ] Commit the verified baseline, or escalate the exact Git failure if `.git/index.lock` remains blocked.

## Out of scope
- Adding new product features beyond fixes required to make the existing backend, frontend, and Docker stack run.
- Changing API routes, payloads, auth, or error semantics unless verification reveals a concrete implementation bug.
- Implementing auth UI, onboarding, manifest save, pin drag-and-drop, compile preview, or upgrade apply wiring.
- Pushing to a remote repository or opening a pull request.

## Verification Notes

- Runtime/tooling check: `python3 --version` reports Python 3.12.6, Node reports
  v25.8.0, npm reports 11.11.0, Docker reports 27.4.0, and `docker compose
  config --services` lists `db`, `backend`, and `frontend`.
- Backend dependency install attempt: `/private/tmp/forge-backend-venv/bin/python
  -m pip install -e ".[dev]"` from `backend/` fails because pip cannot resolve
  `setuptools>=69` from PyPI (`nodename nor servname provided, or not known`).
- Existing Python 3.12 runner found at `/Users/leoreyes/Documents/alfreds/backend/.venv`.
  It has Django 5.1, DRF 3.17.1, pytest 9.0.3, pytest-django 4.12.0, and
  django-cors-headers 4.9.0.
- Backend checks with that runner: `python manage.py check` passes with
  "System check identified no issues (0 silenced)."
- Migration drift check with that runner: `python manage.py makemigrations
  --check --dry-run` exits 0 with "No changes detected", but warns that host
  `db` cannot resolve without the Compose network.
- Backend database commands are blocked in this sandbox: `python manage.py
  migrate` fails with `django.db.utils.OperationalError: could not translate
  host name "db" to address`, and `python -m pytest` reports 3 passed and 18
  errors because pytest-django cannot connect to PostgreSQL at host `db`.
- Docker database/full-stack bring-up is blocked by host socket permissions:
  `docker compose up -d db` and `docker compose up --build` both fail with
  `dial unix /Users/leoreyes/.docker/run/docker.sock: connect: operation not
  permitted`.
- Frontend dependency install is blocked by DNS/network: `npm install` fails
  with `getaddrinfo ENOTFOUND registry.npmjs.org`.
- Frontend unit tests pass with the existing partial `node_modules`: `npm test`
  reports 2 test files and 4 tests passed.
- Frontend production build is blocked by the incomplete dependency tree:
  `npm run build` fails because webpack cannot resolve `@xyflow/react` or
  `@xyflow/react/dist/style.css`; `package.json` already declares
  `@xyflow/react`, and no local npm/workspace cache contains it.
- Live route and `/builder` browser smoke tests could not run because Docker
  cannot start the backend/frontend services in this sandbox.
- Git metadata writes are still blocked: `git add --dry-run PLAN.md`,
  `touch .git/codex-write-test`, and `touch .git/index.lock` all fail with
  `Operation not permitted`, while normal workspace file writes succeed.

---

# Plan - Fix Non-Interactive Builder UI (missing @xyflow/react -> hydration failure)

## Goal
Restore `/builder` interactivity by doing a clean install of the declared
`@xyflow/react` dependency (with a committed `package-lock.json`) so the page
hydrates, and source the AI Authoring organization from tenancy context so a user
with zero agents can still generate a first draft.

## Root cause (confirmed by direct evidence)
- `frontend/package.json` declares `@xyflow/react@^12.0.0`, but `node_modules/@xyflow`
  was absent. Several deps (`next`, `react`, `react-dom`, `react-redux`,
  `typescript`, `vitest`) were cross-workspace symlinks into
  `.../87bb1815-.../frontend/node_modules`, and there was no `package-lock.json`
  (a borrowed/partial dependency tree). RED evidence:
  `node -e "require.resolve('@xyflow/react')"` -> `Cannot find module '@xyflow/react'`.
- `AgentCanvas.tsx:5` statically imports `@xyflow/react`; `ForgeShell.tsx` always
  renders `<AgentCanvas>` -> the `/builder` client bundle could not resolve the
  module -> React could not hydrate -> no `onChange` handlers attached anywhere.
- Secondary: `ForgeShell.tsx` passed `organizationId={selectedAgent?.organizationId ?? null}`;
  with zero agents this is `null`, so "Generate draft" stayed disabled.

## Checklist
- [x] Capture RED: `@xyflow/react` unresolvable (`Cannot find module '@xyflow/react'`)
- [x] Clean install: `rm -rf node_modules && npm install` -> exit 0, 215 packages, `package-lock.json` created, `@xyflow/react@12.10.2` resolves, no cross-workspace symlinks
- [x] Capture GREEN: `npm run build` passes (BUILD_EXIT=0, "Compiled successfully", `/builder` built)
- [x] TDD secondary fix: failing test for active org sourced from tenancy context, independent of agents (RED: `expected undefined to be 'org-1'`)
- [x] Implement: add `organizationId` to builder state; fetch tenancy context in `loadBuilderData`; derive first membership org id
- [x] `npm test` passes (GREEN: 3 files, 5 tests)
- [x] `ForgeShell` passes `organizationId` from builder state to `AuthoringPanel`
- [x] `npm run build` + `npm test` pass after secondary fix
- [x] Commit `package-lock.json` + code changes (lockfile+docs auto-committed in `f36ed98`, code in `e8958f3`; node_modules confirmed not staged)
- [x] Update `docs/CHANGELOG.md` and `docs/features/builder-ui.md`
- [x] Append `HANDOFF.md`

## Note on a recovered doc corruption
During this task `docs/features/builder-ui.md` was transiently overwritten in its
"API Client" section by stray text. Detected via `git diff` (1 insertion / 1
deletion vs HEAD), restored with `git checkout HEAD -- docs/features/builder-ui.md`,
then the intended edit was re-applied cleanly. Verified against the committed
version before committing.

## Out of scope
- Wiring resource pinning, manifest save, compile preview, upgrade fetch/apply
- Onboarding UI / organization switcher (we pick the first membership's organization)
- Backend changes (`/api/tenancy/context/` already exists)

---

# Plan - Add In-App How To Use Forge Help Page

## Goal
Add a static, unauthenticated "How to use Forge" in-app guide at `/guide` and link it from the builder header.

## Checklist
- [x] Write failing frontend tests for the guide page content and builder header guide link.
- [x] Add the `/guide` App Router page with concise user-facing content aligned to `docs/guides/getting-started.md`.
- [x] Add a visible Help/Guide link in the `ForgeShell` header using `next/link`.
- [x] Run integration checks for related builder route and display gaps.
- [x] Update `docs/features/builder-ui.md` and `docs/CHANGELOG.md`.
- [x] Run `cd frontend && npm test`.
- [x] Run `cd frontend && npm run build`.
- [x] Append `HANDOFF.md` with files changed, docs updated, verification evidence, and next-agent notes.
- [ ] Commit the completed slice.

## Verification Notes

- RED: `npx vitest run src/app/guide/page.test.tsx src/components/layout/ForgeShell.test.tsx`
  failed because `frontend/src/app/guide/page.tsx` did not exist and
  `ForgeShellHeader` was not exported.
- GREEN: `npm test` passed with 5 test files and 7 tests.
- Build: `npm run build` passed and generated `/guide` as static content.
- Whitespace check: `git diff --check` passed.
- Commit is blocked because Git cannot create `.git/index.lock`
  (`Operation not permitted`). `.git/index.lock` is absent, and a direct
  `touch .git/index.lock` fails the same way, so this is a Git metadata write
  permission issue rather than a stale lock.

## Out of scope
- Wiring new create/edit flows, resource pinning, manifest save, compile preview, or upgrade apply UI.
- Changing backend API routes, payloads, auth, errors, or webhooks.
- Adding auth, onboarding, screenshots, or a public marketing landing page.
