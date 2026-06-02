# Changelog

## 2026-06-02

- Add production deployment: `docker-compose.prod.yml` (single public entry on
  `127.0.0.1:9800` behind a Cloudflare Tunnel), a `bootstrap_user` management
  command that provisions the prod login from env vars, env-gated secure cookies
  and proxy SSL header, a prod frontend image, a `.envs/.prod.env.example`
  template, and `docs/guides/deployment.md`. The dev `forge / forge` account is
  now local-only: the login-page hint is hidden in production builds and the
  starter seed refuses to run with `DEBUG` off (use `bootstrap_user` instead).
- Fix the right-side builder panel not scrolling: the active tab's container now
  stretches into a bounded `minmax(0, 1fr)` grid row, so the Editor (and other
  panels) scroll internally and long pinned-resource lists are fully reachable.
- Fix data endpoints failing in the browser after the trailing-slash fix:
  browsers had cached the earlier permanent (308/301) API redirects and kept
  looping on them. API requests now use `cache: "no-store"` so cached redirects
  are bypassed and responses are always fresh.
- Add builder authentication: a `/login` page and an auth guard that redirects
  unauthenticated visitors away from `/builder`. Backend `POST /api/auth/login/`,
  `POST /api/auth/logout/`, and `GET /api/auth/me/` establish a Django session;
  the client sends `X-CSRFToken` on writes. A logged-in user with no membership
  is given a personal organization so the builder is never stuck with everything
  disabled. Added a "Sign out" control to the builder header.
- Add multi-target export: `POST /api/agents/{id}/compile/` now renders the
  manifest into downstream agent-config files (CLAUDE.md, AGENTS.md, Cursor,
  Windsurf, Gemini, Copilot) plus a portable system prompt, with an optional
  single-source-of-truth mode where non-canonical files reference one canonical
  file (e.g. AGENTS.md references CLAUDE.md). `GET /api/agents/export-targets/`
  lists the catalog; rendered artifacts persist on the compiled snapshot.
- Wire the builder write suite: create and version resources, create agents, edit
  manifests, add/remove/reorder pins and Save, compile/export with copy and
  download, save AI-generated drafts as real agents, and fetch/apply assisted
  upgrades. The right column is now tabbed (Editor / AI / Export / Upgrades) and
  the library has type filters and resource preview.
- AI draft generation now injects the organization's existing resource catalog so
  drafts reuse rulesets and skills via pins instead of reinventing prose.
- Add the `seed_starter_library` management command: a starter catalog of coding
  rulesets (DRY, SOLID, Redux Toolkit, Clean Code, TDD, Strict TypeScript,
  Conventional Commits, Accessibility, Secure Coding), skills, an example tool,
  and two template agents.
- Allow cross-origin credentials so the builder's session-authenticated writes
  work from the Next.js dev origin.
- Fix the Docker dev proxy: align Next with Django's trailing-slash routes
  (`trailingSlash: true` plus a trailing slash on the `/api/*` rewrite
  destination) so API calls no longer bounce between Next's 308 and Django's 301
  APPEND_SLASH redirects. Verified end-to-end in `docker compose` (list agents,
  compile/export) via the proxy.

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
