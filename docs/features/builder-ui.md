# Builder UI

The Forge builder uses a hybrid layout: a resource library, a visual canvas, and
a side-panel editor.

## User Workflow

Users browse resources, attach exact versions to an agent, select canvas cards,
edit details in the side panel, and save layout changes as manifest metadata.

## UX Rules

- Keep heavy text and JSON schema editing in the side panel.
- Use the canvas for structure and relationships.
- Make it visible when a resource edit creates a new version instead of
  mutating the existing version.

## Relevant Routes

- `/builder`
