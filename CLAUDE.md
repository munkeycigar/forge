# Forge

## Overview
Forge is a visual builder for composing AI agents from reusable skills. Rather than hand-writing sprawling system prompts, you assemble an agent from modular building blocks: discrete skills (code generation, review, refactoring, test authoring), a defined system role, and a shared ruleset of principles and guardrails the agent must follow. Each piece is editable in place — toggle a skill on or off, rewrite its definition in a text pane, attach tool bindings, or layer in coding standards like SOLID, strict typing, and test-coverage thresholds. Because skills are stored as versioned, reusable records, editing one propagates to every agent that references it, and the same definition can be both human-edited and machine-generated without drift.
The system runs on a structured manifest under the hood, which unlocks a two-way authoring loop. You can describe intent in plain language — "a software development agent that follows our coding standards and always writes tests" — and have an LLM generate a complete agent definition that renders directly onto the canvas, then refine any individual skill manually or ask the AI to expand it in a targeted pass. At runtime, an agent compiles down to a single system prompt (role + attached skill definitions + ruleset + tool schemas), making it portable to any orchestration layer. The result is a workflow where humans and AI collaborate on the same editable artifact: fast generation when you want a starting point, precise manual control when standards and consistency matter.

## Requirements
Forge is a visual builder for composing AI agents from reusable skills. Rather than hand-writing sprawling system prompts, you assemble an agent from modular building blocks: discrete skills (code generation, review, refactoring, test authoring), a defined system role, and a shared ruleset of principles and guardrails the agent must follow. Each piece is editable in place — toggle a skill on or off, rewrite its definition in a text pane, attach tool bindings, or layer in coding standards like SOLID, strict typing, and test-coverage thresholds. Because skills are stored as versioned, reusable records, editing one propagates to every agent that references it, and the same definition can be both human-edited and machine-generated without drift.
The system runs on a structured manifest under the hood, which unlocks a two-way authoring loop. You can describe intent in plain language — "a software development agent that follows our coding standards and always writes tests" — and have an LLM generate a complete agent definition that renders directly onto the canvas, then refine any individual skill manually or ask the AI to expand it in a targeted pass. At runtime, an agent compiles down to a single system prompt (role + attached skill definitions + ruleset + tool schemas), making it portable to any orchestration layer. The result is a workflow where humans and AI collaborate on the same editable artifact: fast generation when you want a starting point, precise manual control when standards and consistency matter.

## Tech Stack
- **Web Application** — typescript: react, nextjs, mui, redux
- **Web Application** — python: django
- **API / Backend** — python: django_rest

- **Database**: postgresql

- **Deployment target**: docker

## Architecture
<!-- The planning agent will fill this in during the planning session -->

## Key Files & Directories
<!-- Document important paths here as they are created -->