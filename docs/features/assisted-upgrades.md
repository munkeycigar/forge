# Assisted Upgrades

Agents remain pinned to exact versions until a user explicitly upgrades them.

## User Workflow

Forge shows outdated indicators when newer resource versions exist. Users can
preview a version diff, upgrade one pinned reference, or bulk upgrade selected
agents.

The builder shell includes an upgrade status panel below the manifest editor.
When upgrade rows are present in builder state, each row shows the resource,
type, current-to-latest version span, latest summary, and an expandable unified
diff preview. When no rows are present, the panel shows a quiet current-state
indicator. Fetching outdated rows for the selected agent and applying upgrades
from the UI are follow-on wiring tasks.

## Maintainer Notes

Upgrade operations update agent manifests only. They must never modify immutable
resource versions.

The backend compares each pinned resource version to that resource's latest
version. Outdated previews include the current and latest version IDs, the
resource name/type, the latest version change summary, and a unified diff from
the pinned body to the latest body.

Upgrade requests accept a list of `{ pinId, targetVersionId }` selections. A
target must be a newer version of the same resource as the current pin; applying
an upgrade updates `AgentResourcePin.resource_version` and leaves all
`ResourceVersion` rows unchanged.

## Relevant API Routes

- `GET /api/agents/{id}/upgrades/`
- `POST /api/agents/{id}/upgrades/apply/`
