# Project Status: Forge

<!-- alfreds-project-status -->

Last updated: 2026-05-30T07:24:00-07:00

## Goal
Forge is a visual builder for composing AI agents from reusable skills. Rather than hand-writing sprawling system prompts, you assemble an agent from modular building blocks: discrete skills (code generation, review, refactoring, test authoring), a defined system role, and a shared ruleset of principles and guardrails the agent must follow. Each piece is editable in place — toggle a skill on or off, rewrite its definition in a text pane, attach tool bindings, or layer in coding standards like SOLID, strict typing, and test-coverage thresholds. Because skills are stored as versioned, reusable records, editing one propagates to every agent that references it, and the same definition can be both human-edited and machine-generated without drift.
The system runs on a structured manifest under the hood, which unlocks a two-way authoring loop. You can describe intent in plain language — "a software development agent that follows our coding standards and always writes tests" — and have an LLM generate a complete agent definition that renders directly onto the canvas, then refine any individual skill manually or ask the AI to expand it in a targeted pass. At runtime, an agent compiles down to a single system prompt (role + attached skill definitions + ruleset + tool schemas), making it portable to any orchestration layer. The result is a workflow where humans and AI collaborate on the same editable artifact: fast generation when you want a starting point, precise manual control when standards and consistency matter.

## Current State
The builder is now a working authoring surface. Users can create and version
resources, create and edit agents, pin/reorder exact versions and save, generate
and save AI drafts, fetch/apply assisted upgrades, and compile/export the
manifest into multiple downstream agent-config files (CLAUDE.md, AGENTS.md,
Cursor, Windsurf, Gemini, Copilot) plus a portable system prompt, with an
optional single-source-of-truth reference mode. A `seed_starter_library` command
provides starter coding rulesets, skills, and template agents. Backend pytest
(31) and frontend vitest (10) pass, and `next build` is green.

## Active Focus
Session login is in: `/login`, an auth guard that redirects unauthenticated
users, session endpoints with CSRF, and auto-org for membership-less users.
Remaining onboarding work: sign-up and team invites, and the JWT/refresh-cookie
approach from the 2026-05-30 spec (current auth is Django session-based).

## Next Action
Add sign-up + invite screens (and optionally migrate session auth to JWT). Run
locally via Docker: `docker compose up --build -d`, then
`docker compose exec backend python manage.py seed_starter_library`, and open
http://localhost:52144/builder (sign in as forge / forge).

## Blockers
- None for backend tests or the frontend build in this workspace. Backend tests
  run against PostgreSQL on `localhost:5432` (`postgres`/`postgres`) using the
  Alfreds venv; Docker Compose was not exercised here.

## Decisions
- Multi-target export renders from a structured manifest document, not the system
  prompt text, so each target format evolves independently.
- Full JWT auth/invite UI is deferred to its own slice; this work uses the
  existing session auth plus a seeded session for local development.

## Links
- _None._
