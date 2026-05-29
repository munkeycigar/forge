# Code Review Agent Context

## Project Standards

- No API endpoint may return tenant-owned records without filtering by the
  acting user's organization membership.
- Service functions must receive the acting user when permissions matter.
- Resource versions are immutable after creation.
- Agent compilation must resolve pinned resource versions only.
- Upgrade operations must update agent manifests only.
- CLI subprocess calls from Django must use `start_new_session=True`.
- API surface changes must update `API.md`.
- Code or behavior changes must update human-facing docs under `docs/`.

## Known Anti-Patterns to Flag

- Mutating a `ResourceVersion` after creation.
- Returning cross-tenant data or relying only on frontend filtering.
- Storing prompt-only tool schemas as executable runtime integrations.
- Adding frontend API calls without matching `API.md`.
- Letting a 301/308 trailing-slash redirect chain sit in frontend API calls.
- Treating AI-generated content as saved data before validation succeeds.

## Review Priorities

Check authorization boundaries first, then versioning immutability, compiler
determinism, API contract drift, and test coverage for the changed behavior.
