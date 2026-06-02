# Builder UI

The Forge builder uses a hybrid layout: a resource library, a visual canvas, and
a side-panel editor.

## User Workflow

Users create agents, edit role and instructions, browse and filter the library,
create and version resources, pin/reorder exact resource versions, save the
manifest, compile and export downstream config files, generate and save AI
drafts, and fetch/apply assisted upgrades. Authentication and team-invite UI are
the remaining follow-on work; local development uses a seeded session.

## Current Builder UI

The `/builder` route renders a three-column workspace: a filterable resource
library, a center column with an agent toolbar (agent selector + New Agent) above
the React Flow canvas, and a tabbed right panel. The desktop grid keeps a fixed
library column and right panel around a flexible canvas; narrow screens stack the
same regions with stable minimum heights.

The right panel has four tabs:

- **Editor** — edit the agent name, role, and instructions, toggle tool-schema
  inclusion, and add/remove/reorder pinned resources, then Save (`PATCH
  /api/agents/{id}/`).
- **AI** — generate a draft agent from intent (the prompt includes the
  organization's resource catalog so drafts reuse existing resources), preview it,
  and Save as agent; or expand a resource into a new immutable version.
- **Export** — pick which AI agents the rules target, optionally enable
  single-source-of-truth reference mode, compile, and copy or download each
  generated file. See `export-targets.md`.
- **Upgrades** — check for outdated pins and apply upgrades per row or all at once.

The library supports type filters (Skills / Rules / Tools), search, a New
Resource dialog (whose body field invites pasting an existing CLAUDE.md,
.cursorrules, or ESLint config), and click-to-preview with edit-as-new-version.

The canvas uses saved manifest layout data when present and otherwise renders a
non-empty fallback graph for the selected agent so the builder is usable before
layout metadata exists.

`ForgeShell` loads tenancy context, resources, and agents on mount; write thunks
re-fetch builder data after each mutation and preserve the selected agent. The
active organization is sourced from the first tenancy membership
(`/api/tenancy/context/`), so authoring works on a fresh database before any
agent exists.

## In-app Help Page

The `/guide` route provides a static "How to use Forge" page linked from the
builder header. It condenses the getting-started guide into user-facing product
concepts: Forge is a builder rather than a runtime, resources are immutable and
versioned, agents pin exact versions, manifests compile and export to each AI
agent's config file (CLAUDE.md, AGENTS.md, Cursor, and so on) plus a portable
system prompt, AI authoring drafts reuse existing resources and need review, and
assisted upgrades are explicit. The remaining limitations it states are that
Forge never executes agents and that authentication/invite UI is still to come.

## UX Rules

- Keep heavy text and JSON schema editing in the side panel.
- Use the canvas for structure and relationships.
- Keep the library, canvas, and editor dimensions stable during loading and
  empty states.
- Make it visible when a resource edit creates a new version instead of
  mutating the existing version.

## Relevant Routes

- `/builder`
- `/guide`

## API Client

Frontend API helpers normalize calls to canonical trailing-slash routes under
`/api/`, for example `/api/library/resources/` and `/api/agents/`.
