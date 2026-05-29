# UI/UX Agent Context

## Design System

- Use MUI components and the theme in `frontend/src/styles/theme.ts`.
- Keep cards at 6px border radius to match the theme.
- Use restrained operational UI: dense, scannable, and work-focused.

## Component Patterns

- Builder layout lives in `frontend/src/components/layout/`.
- Canvas components live in `frontend/src/components/canvas/`.
- Resource library components live in `frontend/src/components/library/`.
- Side-panel editing lives in `frontend/src/components/editor/`.
- Upgrade UI lives in `frontend/src/components/upgrades/`.
- AI authoring UI lives in `frontend/src/components/ai/`.

## Conventions

- Use icon buttons with tooltips for compact actions when an MUI icon exists.
- Keep heavy text editing in the side panel, not inside canvas nodes.
- Make fixed UI regions use stable grid dimensions so the canvas and panels do
  not jump while data loads.
- Avoid marketing-page composition for the builder; the first screen should be
  the usable tool surface.
- Make outdated pin indicators visible but not noisy, with diffs available on
  explicit user action.
