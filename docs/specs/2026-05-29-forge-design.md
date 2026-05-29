# Project: Forge

## Overview
Forge is a multi-tenant visual builder for composing AI agents from reusable,
versioned building blocks. Users assemble agents from roles, skills, rulesets,
and tool schemas on a hybrid canvas, then compile those structured manifests
into portable system prompts for use in downstream orchestration layers.

Forge is a builder, not a runtime. It stores and compiles agent definitions, but
does not execute generated agents or call their tools.

## Requirements
- Support full multi-tenant usage from v1 with organizations, teams, users,
  ownership, and permission-aware access to every resource.
- Store skills, rulesets, and tool schemas as reusable, versioned library
  resources.
- Make every edit to a library resource create a new immutable version.
- Make agents pin exact resource versions so compiled prompts are reproducible.
- Surface assisted upgrade flows when pinned resources have newer versions,
  including outdated indicators, version diffs, and one-click or bulk upgrades.
- Store agents as structured manifests containing role, instructions, pinned
  resources, canvas layout metadata, and compilation settings.
- Compile a manifest into one portable system prompt composed from the role,
  instructions, pinned skill definitions, pinned ruleset definitions, and pinned
  tool schemas.
- Provide a hybrid builder UI with a visual canvas for composition and a
  full-height side-panel editor for text and schema editing.
- Provide an AI authoring loop that can generate a full draft agent from natural
  language and can expand a specific skill, ruleset, or tool schema.
- Power AI authoring through host-authenticated CLI providers rather than
  direct API keys or per-organization LLM credentials.
- Persist human-facing documentation under `docs/` and keep it current as
  features land.

## Technical Stack
- Frontend: Next.js, React, TypeScript, MUI, Redux
- Backend: Django, Django REST Framework
- Database: PostgreSQL
- Runtime/deployment: Docker
- AI provider execution: Django subprocess calls to authenticated local CLIs
- Documentation: Markdown files under `docs/`

## Architecture
Forge is split into a Next.js frontend, a Django REST backend, and PostgreSQL
persistence.

The backend owns tenancy, authorization, versioned resources, immutable resource
versions, agent manifests, prompt compilation, upgrade previews, and AI
authoring jobs. Permission checks happen before resource reads, writes, version
creation, manifest updates, compilation, upgrade operations, and AI generation.

The frontend owns the builder experience. It presents a resource library,
agent canvas, side-panel editor, upgrade indicators, diff previews, and AI
authoring entry points. The canvas is used for structural composition; the side
panel is used for serious text and JSON-schema editing.

The data backbone is a uniform versioned-resource model. Skills, rulesets, and
tool schemas share the same lifecycle: stable resource identity, immutable
versions, exact version pinning from agents, and explicit assisted upgrades.

The compiler resolves only pinned resource versions. This means a compiled
prompt can be reproduced later as long as the agent manifest and pinned resource
versions still exist.

AI authoring uses backend jobs that shell out to host-authenticated CLI tools
such as Claude Code, Codex, or Gemini CLI. Subprocess execution must use
`start_new_session=True` to isolate child processes from Django development
server signal handlers. AI output is parsed into structured resource and
manifest data before it is saved.

## Features

### Feature 1: Multi-Tenant Foundation
- Description: Organizations, teams, users, ownership, and permission checks for
  all Forge resources.
- Acceptance Criteria:
  - [ ] Users can belong to organizations.
  - [ ] Organizations can contain teams.
  - [ ] Resources are scoped to an organization and can optionally be associated
        with a team.
  - [ ] API reads and writes are filtered by organization membership and
        resource permissions.
  - [ ] Unauthorized users cannot read, update, compile, upgrade, or generate
        resources outside their allowed scope.

### Feature 2: Versioned Resource Library
- Description: A shared model for skills, rulesets, and tool schemas with
  immutable versions.
- Acceptance Criteria:
  - [ ] Users can create skill, ruleset, and tool resources.
  - [ ] Users can create new immutable versions without mutating prior versions.
  - [ ] Users can browse current and historical versions.
  - [ ] Tool resources store only schema data: name, description, and parameter
        JSON schema.
  - [ ] The same versioning API shape works across all resource types.

### Feature 3: Agent Manifest
- Description: Agents are stored as structured manifests with pinned resource
  versions and canvas metadata.
- Acceptance Criteria:
  - [ ] An agent has role/persona text, instructions, pinned skills, pinned
        rulesets, pinned tools, compilation settings, and canvas layout data.
  - [ ] Every resource reference points to an exact immutable version.
  - [ ] Updating an agent's pins changes the manifest without mutating resource
        versions.
  - [ ] The manifest can be fetched and rendered by the builder UI.

### Feature 4: Prompt Compiler
- Description: Compile an agent manifest into one portable system prompt.
- Acceptance Criteria:
  - [ ] The compiler resolves only the exact versions pinned by the manifest.
  - [ ] The compiled prompt includes role, instructions, skills, rulesets, and
        tool schemas in a deterministic order.
  - [ ] Compiling the same manifest and resource versions produces the same
        prompt content.
  - [ ] Missing, deleted, unauthorized, or inaccessible pins return explicit
        errors rather than partial prompts.

### Feature 5: Hybrid Builder UI
- Description: A visual canvas plus side-panel editor for composing and editing
  agents.
- Acceptance Criteria:
  - [ ] The builder displays an agent and its attached resources as connected
        canvas cards.
  - [ ] Users can browse library resources and attach exact versions to an
        agent.
  - [ ] Selecting a card opens a full-height side panel for editing role,
        instructions, resource metadata, resource versions, or tool schemas.
  - [ ] Canvas layout changes are saved as manifest metadata.
  - [ ] The UI makes it clear when a resource edit creates a new version rather
        than mutating an existing version.

### Feature 6: Assisted Resource Upgrades
- Description: Help users move pinned agents to newer resource versions without
  silent propagation.
- Acceptance Criteria:
  - [ ] Agents show outdated indicators when a pinned resource has a newer
        version available.
  - [ ] Users can preview diffs from the currently pinned version to a selected
        newer version.
  - [ ] Users can upgrade one pinned reference on one agent.
  - [ ] Users can bulk upgrade all selected agents that pin an older version.
  - [ ] Upgrade operations update agent manifests only; they never modify
        immutable resource versions.

### Feature 7: AI Authoring Loop
- Description: Generate draft agents and targeted resource expansions from
  natural language using host-authenticated CLI providers.
- Acceptance Criteria:
  - [ ] Users can submit natural-language intent and receive a draft agent
        manifest with generated resource drafts.
  - [ ] Generated agents render onto the canvas and remain manually editable.
  - [ ] Users can ask AI to expand a specific skill, ruleset, or tool schema,
        creating a proposed new resource version.
  - [ ] AI output is validated into structured manifest and resource payloads
        before saving.
  - [ ] CLI subprocess calls use `start_new_session=True`.
  - [ ] Failed, malformed, or timed-out AI runs produce user-visible errors and
        do not corrupt existing saved versions.

### Feature 8: Human-Facing Documentation
- Description: Maintain project documentation for future users and maintainers.
- Acceptance Criteria:
  - [ ] `docs/README.md` explains what Forge is, who it is for, how to run it,
        and the tech stack.
  - [ ] `docs/architecture.md` explains the system shape, modules, data flow,
        and conventions.
  - [ ] `docs/features/` contains one Markdown file per major feature epic.
  - [ ] `docs/CHANGELOG.md` records notable user-visible changes newest first.
  - [ ] Feature work updates documentation in the same implementation slice.

## Integration Map
For each feature, this table lists what data it consumes from other features and
what downstream features it affects.

| Feature | Reads from | Writes to / Affects |
| --- | --- | --- |
| Multi-Tenant Foundation | User identity and organization membership | All resource, agent, compiler, upgrade, and AI endpoints must filter by tenant and permissions |
| Versioned Resource Library | Tenant ownership and permission data | Agent manifests pin resource versions; compiler resolves resource versions; upgrade flow compares versions; AI authoring creates draft resources and new versions |
| Agent Manifest | Tenant data; pinned resource versions; canvas layout | Builder UI renders manifests; compiler compiles manifests; upgrade flow updates pinned references; AI generation creates draft manifests |
| Prompt Compiler | Agent manifest; pinned skill versions; pinned ruleset versions; pinned tool versions; tenant permissions | Produces compiled prompt output for users and downstream orchestration layers |
| Hybrid Builder UI | Tenancy context; resource library; agent manifests; compiler previews; upgrade status; AI job status | Updates manifests, resource metadata, resource versions, canvas layout, upgrade pins, and AI authoring requests |
| Assisted Resource Upgrades | Agent manifests; versioned resource history; tenant permissions | Updates agent pinned references and outdated state visible in the builder |
| AI Authoring Loop | Tenant context; prompt templates; existing manifests or resources for targeted expansion | Creates draft manifests, draft resources, and proposed new immutable versions visible in the builder and library |
| Human-Facing Documentation | Implemented feature behavior; routes; endpoints; setup commands | Guides maintainers, QA, and future feature planning |

## Implementation Tasks
1. [ ] Initialize human-facing `docs/` structure and fill required project docs
   (estimated complexity: medium).
2. [ ] Implement multi-tenant auth, organizations, teams, memberships, and
   permission enforcement (estimated complexity: high).
3. [ ] Implement the uniform versioned-resource model for skills, rulesets, and
   tool schemas (estimated complexity: high).
4. [ ] Implement agent manifests with exact pinned resource versions and canvas
   metadata (estimated complexity: high).
5. [ ] Implement prompt compilation from pinned manifest inputs (estimated
   complexity: medium).
6. [ ] Build the resource library UI and side-panel editing flows (estimated
   complexity: high).
7. [ ] Build the agent canvas and manifest editing UI (estimated complexity:
   high).
8. [ ] Implement outdated detection, diff previews, and assisted upgrade
   actions (estimated complexity: high).
9. [ ] Implement CLI-backed AI authoring jobs for full-agent generation and
   targeted resource expansion (estimated complexity: high).
10. [ ] Add feature documentation and changelog updates for each shipped epic
    (estimated complexity: medium).

## Roadmap
Milestone 0 establishes tenancy, authentication, authorization, and project
documentation.

Milestone 1 delivers the versioned-resource library for skills, rulesets, and
tool schemas.

Milestone 2 delivers agent manifests and the deterministic compiler.

Milestone 3 delivers the hybrid builder UI with resource library, canvas, and
side-panel editor.

Milestone 4 delivers assisted upgrades with outdated indicators, diffs, and
bulk upgrade actions.

Milestone 5 delivers CLI-powered AI authoring for draft agent generation and
targeted resource expansion.

## Non-Goals
- Forge does not execute generated agents.
- Forge does not invoke the tool schemas attached to an agent.
- Forge does not manage per-organization LLM API keys in v1.
- Forge does not silently update agents when a resource changes; upgrades are
  explicit so compiled prompts remain reproducible.

## Questions/Clarifications Needed
- None. The major product, tenancy, versioning, UI, and AI-provider decisions
  have been resolved for this design.
