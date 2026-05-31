# Changelog

## 2026-05-30

- Add an in-app `/guide` help page linked from the builder header, covering
  Forge concepts, AI authoring, assisted upgrades, and current UI limitations.
- Fix the non-interactive Builder UI: install the declared `@xyflow/react`
  dependency with a committed `package-lock.json` so the `/builder` client bundle
  resolves React Flow and the page hydrates. AI authoring Intent/Instruction
  inputs now accept typed text again (the whole page previously failed to hydrate
  because the statically imported canvas module was missing).
- Source the AI authoring organization from tenancy context
  (`/api/tenancy/context/`) instead of the selected agent, so "Generate draft"
  enables on a fresh database with zero agents once an intent is entered.
- Add an end-user "Getting Started" guide (`docs/guides/getting-started.md`)
  covering startup, organization/team onboarding, versioned resources, agent
  composition and pinning, manifest compilation, assisted upgrades, AI authoring,
  and troubleshooting; link it from `docs/README.md`.
- Record the first full-stack baseline verification attempt and the current
  environment blockers for backend database checks, frontend dependency install,
  Docker smoke testing, and Git commits.
- Fix the Docker Compose development runtime so PostgreSQL, Django, and Next.js
  build and start together with service health checks, backend migrations, and
  stable host ports.

## 2026-05-29

- Document the implemented API request/response examples, current builder
  capabilities, QA routes, and regression commands for maintainers.
- Add frontend AI authoring and assisted-upgrade panels to the builder shell,
  including AI job entry forms, upgrade counts, and expandable diff previews.
- Add the core hybrid builder workspace with a searchable resource library,
  React Flow canvas, and side-panel manifest editor.
- Scaffold the Next.js frontend with `/builder`, MUI providers, Redux builder
  state, typed trailing-slash API helpers, and a Docker Compose frontend service.
- Add CLI-backed AI authoring jobs for draft-agent generation and resource
  expansion.
- Add assisted upgrade APIs for outdated pin detection, diff previews, and
  explicit resource-version pin updates.
- Add agent manifest APIs, exact resource-version pins, deterministic prompt
  compilation, and persisted compiled prompt snapshots.
- Add tenant-filtered immutable resource library APIs for skills, rulesets, and
  tool schemas.
- Add organization, team, and membership tenancy models with an authenticated
  tenant context endpoint.
- Scaffold the Django REST backend with Docker Compose, PostgreSQL settings,
  and a public health check.
- Add the initial Forge human-facing documentation structure.
- Establish root architecture, API, and role-specific agent context files.
