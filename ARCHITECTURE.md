# Architecture - Forge

Canonical architectural map for this project. Agents must read this file and
`CLAUDE.md` before making structural changes. Keep it current as the system
evolves.

## Product Shape

Forge is a multi-tenant visual builder for composing AI agents from reusable,
versioned skills, rulesets, and tool schemas. Teams assemble structured agent
manifests, pin exact resource versions for reproducibility, and compile those
manifests into portable system prompts for downstream orchestration layers.

Forge is a builder, not a runtime. It stores and compiles agent definitions, but
does not execute generated agents or invoke attached tools.

## Tech Stack

- Frontend: Next.js App Router, React, TypeScript, MUI, Redux Toolkit, React Flow
  through `@xyflow/react`
- Backend: Python, Django 5, Django REST Framework
- Database: PostgreSQL
- Test tooling: pytest for backend coverage; frontend build and component tests
  as the UI lands
- Runtime and deployment target: Docker Compose
- AI authoring: Django subprocess calls to host-authenticated CLI providers

## Key Directories

- `backend/` - Django project, apps, services, API views, and backend tests
- `backend/library/` - versioned resource library models, services, serializers,
  and API views
- `backend/agents/` - agent manifest models, exact resource pins, compiled
  prompt snapshots, compiler service, serializers, and API views
- `backend/ai_authoring/` - CLI provider, AI job model, services, serializers,
  and API views for draft-agent generation and resource expansion
- `frontend/` - Next.js application, builder UI, API client, Redux store, and theme
- `docs/` - human-facing documentation
- `docs/features/` - user and maintainer docs for each feature epic
- `docs/specs/` - approved design specifications
- `implementation-plans/` - Alfreds implementation plans
- `CLAUDE.md` and `CLAUDE.*.md` - agent role context and conventions

## Data Model

Forge is centered on tenant-owned, versioned resources.

- Organization: top-level tenant boundary.
- Team: optional organization subdivision for scoped access.
- Membership: joins users to organizations and teams with roles.
- Resource: stable identity for a reusable skill, ruleset, or tool schema.
- ResourceVersion: immutable snapshot of resource content and metadata.
- Agent: structured manifest with role text, instructions, pinned resource
  versions, canvas layout metadata, and compilation settings.
- AgentPin: exact reference from an agent to a resource version.
- CompiledPromptSnapshot: persisted compiler output and source manifest metadata.
- AiAuthoringJob: tracked CLI-backed generation or expansion run.

Skills, rulesets, and tools share one versioning lifecycle. Tool resources store
schema data only: name, description, and parameter JSON schema.

## Request / Execution Flow

1. A user authenticates and selects an organization/team context.
2. API views filter all tenant-owned querysets by the acting user's membership.
3. Users create or edit library resources.
4. Every resource content edit creates a new immutable `ResourceVersion`.
5. Users assemble agents by pinning exact resource version IDs.
6. The builder saves role text, instructions, pins, compilation settings, and
   canvas layout metadata as the agent manifest.
7. The compiler resolves only pinned versions in deterministic order and returns
   a portable system prompt.
8. Upgrade flows compare pinned versions with newer versions, show diffs, and
   update agent pins only after explicit user action.
9. AI authoring jobs call host-authenticated CLI providers, validate structured
   output, and save draft manifests or proposed new resource versions.

The implemented v1 slice includes the Django apps for tenancy, resources,
agents/compiler, assisted upgrades, and AI authoring. The Next.js builder can
load resources and agents, display a searchable library, render a React Flow
canvas from saved layout or fallback graph data, inspect manifests, submit AI
authoring requests, and display upgrade rows supplied by builder state. Direct
manifest editing, pin drag-and-drop, upgrade fetch/apply wiring, and dedicated
onboarding flows are follow-on work.

## Auth & Permissions

All endpoints except health checks require an authenticated user through Django
REST Framework. Tenant-owned records must be filtered by organization membership
and optional team scope before serialization. Service functions that read,
write, compile, upgrade, or generate tenant-owned data must receive the acting
user and enforce permissions at the service boundary.

Cross-tenant access must fail closed with explicit authorization errors. Agents
cannot compile, upgrade, or reference resource versions outside the acting
user's allowed organization/team scope.

## Agent Orchestration

- Coding agents implement focused tasks from `implementation-plans/`, update
  docs in the same slice, verify, commit, and append `HANDOFF.md`.
- Testing agents expand backend and frontend regression coverage.
- Code review agents check API contracts, data model invariants, permissions,
  and documentation drift.
- QA agents verify routes, workflows, and user-facing behavior.
- UI/UX agents polish the builder experience against the MUI design system.

All agents should read `ARCHITECTURE.md`, `API.md`, `CLAUDE.md`, and the
role-specific `CLAUDE.*.md` file for their responsibility before changing code.

## Important Conventions

- Frontend API calls must use canonical trailing-slash URLs under `/api/`.
- Django service logic belongs in service modules; serializers and views stay thin.
- Resource versions are immutable after creation.
- Agents pin exact resource version IDs; silent propagation is not allowed.
- Prompt compilation must be deterministic for the same manifest and resource
  versions.
- AI subprocess calls from Django must use `start_new_session=True`.
- Forge stores and compiles tool schemas; it does not execute tools.
- Every code-changing task updates `docs/` and `docs/CHANGELOG.md`.

## Known Tradeoffs

- Forge v1 uses host-authenticated CLI providers for AI authoring instead of
  storing per-organization LLM credentials.
- Agent execution is intentionally out of scope for v1.
- Resource upgrades are explicit to preserve reproducible compiled prompts.
- The canvas is for composition structure; detailed editing belongs in the side
  panel to keep complex text and schema editing usable.

## Open Questions

- Dedicated onboarding and test credential flows are deferred until auth UI lands.
- Rate-limit values and production deployment details are still deferred.
- Builder write flows for resource creation, pinning, manifest save, compile
  preview, and upgrade application are not wired in the current frontend slice.
