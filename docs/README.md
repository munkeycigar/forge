# Forge

Forge is a multi-tenant visual builder for composing AI agents from reusable,
versioned building blocks. Teams can define skills, rulesets, and tool schemas,
pin exact versions to an agent manifest, and compile the manifest into one
portable system prompt.

Forge is for teams that want fast AI-assisted agent authoring without giving up
reproducibility, reviewability, and precise manual control.

## Tech Stack

- Frontend: Next.js, React, TypeScript, MUI, Redux Toolkit, React Flow
- Backend: Django, Django REST Framework
- Database: PostgreSQL
- Runtime: Docker Compose
- AI authoring: host-authenticated CLI subprocess providers

## Local Development

Start the app after backend and frontend scaffolding are in place:

```bash
docker compose up --build
```

Backend API routes are served under `/api/`. The frontend builder is served by
the Next.js app at `/builder`.

## Core Concepts

- Organizations and teams scope access to all data.
- Skills, rulesets, and tools are versioned resources.
- Every resource edit creates an immutable version.
- Agents pin exact resource versions.
- Prompt compilation resolves pinned versions only.
- Assisted upgrades move agents to newer versions explicitly.
- AI authoring creates draft manifests and proposed resource versions.
- Forge stores and compiles agent definitions; it does not execute generated agents.
