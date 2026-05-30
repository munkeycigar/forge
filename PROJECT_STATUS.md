# Project Status: Forge

<!-- alfreds-project-status -->

Last updated: 2026-05-30T07:24:00-07:00

## Goal
Forge is a visual builder for composing AI agents from reusable skills. Rather than hand-writing sprawling system prompts, you assemble an agent from modular building blocks: discrete skills (code generation, review, refactoring, test authoring), a defined system role, and a shared ruleset of principles and guardrails the agent must follow. Each piece is editable in place — toggle a skill on or off, rewrite its definition in a text pane, attach tool bindings, or layer in coding standards like SOLID, strict typing, and test-coverage thresholds. Because skills are stored as versioned, reusable records, editing one propagates to every agent that references it, and the same definition can be both human-edited and machine-generated without drift.
The system runs on a structured manifest under the hood, which unlocks a two-way authoring loop. You can describe intent in plain language — "a software development agent that follows our coding standards and always writes tests" — and have an LLM generate a complete agent definition that renders directly onto the canvas, then refine any individual skill manually or ask the AI to expand it in a targeted pass. At runtime, an agent compiles down to a single system prompt (role + attached skill definitions + ruleset + tool schemas), making it portable to any orchestration layer. The result is a workflow where humans and AI collaborate on the same editable artifact: fast generation when you want a starting point, precise manual control when standards and consistency matter.

## Current State
Forge has backend, frontend, and Docker Compose code in place, but the first
end-to-end verified baseline is not established in this workspace. Django system
checks run in an existing Python 3.12 environment, but database-backed backend
commands need a reachable PostgreSQL service. Frontend tests run against the
partial local dependency tree, but production builds need a complete npm install
with `@xyflow/react`.

## Active Focus
Full-stack bring-up and baseline verification.

## Next Action
Repair host-level execution blockers, then rerun the baseline commands:
`python manage.py check`, `python manage.py makemigrations --check --dry-run`,
`python manage.py migrate`, `python -m pytest`, `npm install`,
`npm run build`, and `docker compose up --build`.

## Blockers
- Docker daemon socket access is denied from this workspace:
  `/Users/leoreyes/.docker/run/docker.sock` returns `connect: operation not
  permitted`.
- Network/DNS access to package registries is denied from this workspace:
  pip cannot resolve PyPI and npm cannot resolve `registry.npmjs.org`.
- Git cannot write inside `.git/`; creating `.git/index.lock` fails with
  `Operation not permitted`, so staging and committing are blocked.

## Decisions
- _None._

## Links
- _None._
