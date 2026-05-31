# Builder UI

The Forge builder uses a hybrid layout: a resource library, a visual canvas, and
a side-panel editor.

## User Workflow

Users browse resources, inspect exact pinned versions on an agent, select canvas
cards, review manifest details in the side panel, and submit AI authoring
requests. Direct pinning, manifest editing, layout save, compile preview, and
upgrade apply actions are backend-supported workflows that still need UI wiring.

## Current Builder UI

The `/builder` route renders the core hybrid workspace with a searchable
resource library, React Flow agent canvas, AI authoring panel, read-only
side-panel manifest editor, and assisted-upgrade status panel. The desktop grid
keeps a fixed library column and right-side work stack around a flexible canvas;
narrow screens stack the same regions with stable minimum heights.

The canvas uses saved manifest layout data when present and otherwise renders a
non-empty fallback graph for the selected agent so the builder is usable before
layout metadata exists.

The right-side work stack keeps AI draft/expansion entry points above manifest
editing and pin-upgrade status below it. Upgrade rows expose an explicit diff
preview so outdated indicators stay visible without making the editor noisy.
`ForgeShell` loads tenancy context, resources, and agents on mount. The AI
authoring panel's active organization is sourced from the first tenancy
membership (`/api/tenancy/context/`), not from the selected agent, so draft
generation works on a fresh database before any agent exists. Upgrade rows are
displayed when present in Redux state but are not fetched automatically yet.

## In-app Help Page

The `/guide` route provides a static "How to use Forge" page linked from the
builder header. It condenses the getting-started guide into user-facing product
concepts: Forge is a builder rather than a runtime, resources are immutable and
versioned, agents pin exact versions, compilation produces a portable system
prompt, AI authoring drafts need review, and assisted upgrades are explicit. The
page also states the current UI limitations around create/edit flows, manifest
save, pinning, compile preview, and upgrade apply actions so expectations match
the implemented builder surface.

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
