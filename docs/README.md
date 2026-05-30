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

Start the backend, frontend, and PostgreSQL services:

```bash
docker compose up --build
```

Backend API routes are served under `/api/`. The current backend exposes health,
tenancy, resource library, agent manifest/compiler, assisted upgrade, and AI
authoring routes. The Next.js frontend serves the builder scaffold at
`/builder`.

Configure AI authoring with a host-authenticated CLI command:

```bash
AI_CLI_COMMAND='claude -p'
AI_CLI_TIMEOUT_SECONDS=90
```

Run backend checks from the `backend/` directory after installing dev
dependencies:

```bash
python manage.py check
python -m pytest
```

Run frontend checks from the `frontend/` directory after installing npm
dependencies:

```bash
npm run test
npm run build
```

## Core Concepts

- Organizations and teams scope access to all data.
- Skills, rulesets, and tools are versioned resources.
- Every resource edit creates an immutable version.
- Agents pin exact resource versions.
- Prompt compilation resolves pinned versions only.
- Assisted upgrades move agents to newer versions explicitly.
- AI authoring creates draft manifests and proposed resource versions.
- Forge stores and compiles agent definitions; it does not execute generated agents.
