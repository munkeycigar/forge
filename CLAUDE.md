# Project Context

## Overview

Forge is a multi-tenant visual builder for composing AI agents from reusable,
versioned skills, rulesets, and tool schemas. Teams assemble structured agent
manifests, pin exact resource versions for reproducibility, and compile those
manifests into portable system prompts.

Forge is a builder, not a runtime. It stores and compiles agent definitions but
does not execute generated agents or invoke attached tools.

## Tech Stack

- Next.js + React + TypeScript - frontend builder UI
- MUI - component system
- Redux Toolkit - builder state management
- React Flow - visual agent canvas
- Django + Django REST Framework - API, tenancy, versioning, compiler, and AI jobs
- PostgreSQL - relational persistence
- Docker Compose - local development runtime

## Key Files & Directories

- `backend/` - Django project and apps
- `frontend/` - Next.js app
- `docs/` - human-facing documentation
- `docs/features/` - feature docs by epic
- `implementation-plans/` - Alfreds implementation plans
- `ARCHITECTURE.md` - canonical architectural map for agents
- `API.md` - canonical API contract
- `CLAUDE.coding.md` - coding-specific conventions
- `CLAUDE.testing.md` - testing scope and expected regression coverage
- `CLAUDE.code_review.md` - review invariants and anti-patterns
- `CLAUDE.qa.md` - QA routes, commands, and exclusions
- `CLAUDE.ui_ux.md` - builder UI rules

## Architecture Notes

Skills, rulesets, and tools are immutable versioned resources. Agents pin exact
resource versions. Editing a resource creates a new version and does not silently
change existing agents. Assisted upgrades are explicit manifest updates.

AI authoring uses host-authenticated CLI subprocesses and must call them with
`start_new_session=True`.

## Agent Workflow

- Read `ARCHITECTURE.md`, `API.md`, this file, and the role-specific
  `CLAUDE.*.md` file before making changes.
- Keep `docs/` and `docs/CHANGELOG.md` current in the same task slice as any
  code or behavior change.
- Keep API changes synchronized with `API.md`.
- Commit focused work before handoff.
