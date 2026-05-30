# PLAN — Write end-user "How to use Forge" guide

## Goal
Create a cohesive end-user walkthrough at `docs/guides/getting-started.md` that takes a new team member from zero (`docker compose up`) to a compiled agent, linked from `docs/README.md`, with a `docs/CHANGELOG.md` entry — using `API.md` and the actual UI as the source of truth.

## Checklist
- [x] Read source-of-truth docs (`ARCHITECTURE.md`, `API.md`, `CLAUDE.qa.md`, `docs/README.md`, `docker-compose.yml`, `CLAUDE.coding.md`)
- [x] Read the actual builder UI (`ForgeShell`, `page.tsx` redirect, library/canvas/editor/ai/upgrades components, `builderSlice`)
- [ ] Create `docs/guides/getting-started.md`
- [ ] Section: Start Forge (`docker compose up --build`) + where the builder lives (`/builder`, port 52144) + verified ports
- [ ] Section: Organizations & teams — what scoping means; getting into an org via Django admin/fixtures (`CLAUDE.qa.md`); `GET /api/tenancy/context/`
- [ ] Section: Create versioned resources (skill / ruleset / tool); tools are schema-only (builder, not runtime); `POST /api/library/resources/`
- [ ] Section: Edit a resource → new immutable version + version history (`POST`/`GET /api/library/resources/{id}/versions/`)
- [ ] Section: Compose an agent on the canvas — attach resources, pin exact versions, edit role/instructions; honestly note read-only inspector + API-driven save (`POST`/`PATCH /api/agents/`)
- [ ] Section: Compile manifest → portable prompt (`POST /api/agents/{id}/compile/`) + where to read output
- [ ] Section: Assisted upgrades — outdated badge, vX→vY diff, apply (`GET`/`POST /api/agents/{id}/upgrades[/apply]/`)
- [ ] Section: AI authoring — generate draft agent + expand resource; validated/draft, never executed (`POST /api/ai/generate-agent/`, `POST /api/ai/expand-resource/`, `GET /api/ai/jobs/{id}/`)
- [ ] Section: Troubleshooting (builder not interactive → frontend deps; AI jobs fail → AI_CLI_COMMAND; admin needs superuser; not-yet-wired UI actions)
- [ ] Link guide from `docs/README.md`
- [ ] Add `docs/CHANGELOG.md` entry (newest first, dated 2026-05-30)
- [ ] Update `HANDOFF.md`
- [ ] Verify: file presence + content checks against acceptance criteria; cross-check every route against `API.md`
- [ ] Commit on the worktree branch

## Out of scope
- Building an onboarding UI (deferred until auth UI lands).
- Wiring manifest save / resource pinning / compile preview / upgrade fetch+apply into the frontend (backend-supported, UI not wired).
- Any backend, API, or frontend code change; any `API.md`/`ARCHITECTURE.md` contract change.
- Screenshots (no verified running app in this task; guide uses routes/commands as source of truth).
- Rewriting existing `docs/features/*` stubs beyond linking.
