# Assisted Upgrades

Agents remain pinned to exact versions until a user explicitly upgrades them.

## User Workflow

Forge shows outdated indicators when newer resource versions exist. Users can
preview a version diff, upgrade one pinned reference, or bulk upgrade selected
agents.

## Maintainer Notes

Upgrade operations update agent manifests only. They must never modify immutable
resource versions.

## Relevant API Routes

- `GET /api/agents/{id}/upgrades/`
- `POST /api/agents/{id}/upgrades/apply/`
