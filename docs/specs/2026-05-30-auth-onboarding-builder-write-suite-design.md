# Project: Forge Auth, Onboarding, and Builder Write Suite

## Overview
This design turns the current read-only Forge builder into a usable product
surface. Users will be able to sign up, create an organization, invite teammates
with copyable invite links, create and edit resources and agents, pin exact
resource versions, compile prompt previews, apply assisted upgrades, and read an
in-app guide from the builder header.

Forge remains a builder, not a runtime. It stores versioned resource and agent
definitions, compiles them into portable system prompts, and does not execute
generated agents or attached tool schemas.

## Requirements
- Replace the current session/basic API authentication contract with JWT
  authentication.
- Store the refresh token in an HttpOnly cookie and keep the access token only
  in frontend memory.
- Add signup, login, refresh, logout, current-user, and copyable invite-link
  APIs.
- Preserve the existing organization/team/membership tenant boundary and apply
  it to every protected endpoint.
- Let new users create an organization during signup.
- Let organization owners/admins create copyable invite links without SMTP.
- Let invite recipients preview and accept an invite from `/invite/[token]`.
- Protect the builder route so unauthenticated users are routed to login.
- Wire the full builder write suite: create agents, create resources, create
  resource versions, edit/save agent manifests, pin resource versions, compile
  previews, fetch/apply upgrades, and save AI-generated drafts.
- Add an in-app `/guide` page linked from the builder header.
- Keep `API.md`, `ARCHITECTURE.md`, `docs/features/*`, and
  `docs/CHANGELOG.md` synchronized with the implemented behavior.

## Technical Stack
- Frontend: Next.js App Router, React, TypeScript, MUI, Redux Toolkit, React
  Flow through `@xyflow/react`
- Backend: Django 5, Django REST Framework, `djangorestframework-simplejwt`
- Database: PostgreSQL
- Tests: pytest for backend API coverage; frontend unit/integration tests for
  API client, Redux slices, auth gates, and builder flows
- Runtime: Docker Compose

## Architecture
The backend remains the source of truth for identity, tenancy, authorization,
resources, agents, compilation, upgrades, and AI authoring. The existing
membership model continues to scope tenant-owned data; auth changes should not
weaken or bypass service-level permission checks.

JWT authentication is added in the accounts app. Login, signup, invite
acceptance, and refresh responses return a short-lived access token in the JSON
body. The refresh token is set as an HttpOnly cookie named `forge_refresh` with
`SameSite=Lax`; non-local deployments mark it `Secure`. The frontend stores the
access token in memory only. On app load or page refresh, the frontend calls
`POST /api/auth/refresh/` to restore an access token from the cookie.

The frontend gains an auth state slice and an authenticated API fetch helper.
Protected API calls send `Authorization: Bearer <accessToken>`. A single refresh
retry is allowed on `401` responses; if refresh fails, auth state is cleared and
the user is routed to `/login`.

Builder writes use the API contract that already exists for resources, resource
versions, agents, compilation, and upgrades. Most successful writes re-fetch the
affected resource/agent or reload builder data so the library, canvas, side
panel, compile preview, and upgrade panel stay consistent. Resource content
edits create new immutable versions; existing resource versions are never
mutated. Agent pin edits replace the manifest's exact version references through
the existing `PATCH /api/agents/{id}/` behavior.

The guide page is a static product page inside the Next.js app. It is reachable
without authentication so first-time users can read it before signing in.

## API Contract Changes
### Authentication
- `POST /api/auth/signup/`
  - Request: `email`, `password`, `organizationName`, optional `name`
  - Behavior: creates a Django user, creates an organization, creates an owner
    membership, sets the refresh cookie, and returns an access token.
- `POST /api/auth/login/`
  - Request: `email`, `password`
  - Behavior: validates credentials, sets the refresh cookie, and returns an
    access token.
- `POST /api/auth/refresh/`
  - Request: empty body; reads `forge_refresh`
  - Behavior: returns a new access token if the refresh token is valid.
- `POST /api/auth/logout/`
  - Request: empty body
  - Behavior: clears `forge_refresh` and blacklists the refresh token.
- `GET /api/auth/me/`
  - Behavior: returns the authenticated user and memberships.

Email is the login identifier. To stay on Django's default `User` model for this
phase, signup stores the lowercase email in both `User.email` and
`User.username`, and validates email uniqueness case-insensitively.

### Invites
- `POST /api/invites/`
  - Auth: owner/admin membership in the target organization
  - Request: `organizationId`, optional `teamId`, `role`, optional `expiresAt`
  - Behavior: creates a pending invite and returns one copyable URL.
- `GET /api/invites/{token}/`
  - Auth: public with valid token
  - Behavior: returns organization, team, role, and expiry metadata for preview.
- `POST /api/invites/{token}/accept/`
  - Auth: public or authenticated
  - Request for new users: `email`, `password`, optional `name`
  - Request for signed-in users: empty body
  - Behavior: creates or reuses the user, creates the membership, marks the
    invite accepted, sets/refreshes auth tokens, and returns current user state.

Invite tokens are random high-entropy values. The database stores only a hash of
the token; the raw token is shown once in the copyable URL response.

## Features
### Feature 1: JWT Auth and Session Restoration
- Description: Users authenticate through JWT access tokens and refresh-cookie
  restoration rather than DRF session/basic auth.
- Acceptance Criteria:
  - [ ] Signup creates a user, organization, owner membership, refresh cookie,
        and in-memory access token.
  - [ ] Login issues the same token pair for an existing user.
  - [ ] Refresh returns a new access token from a valid HttpOnly cookie.
  - [ ] Logout clears the refresh cookie and frontend auth state.
  - [ ] Protected endpoints reject missing or invalid access tokens with `401`.
  - [ ] Tenant filtering still rejects cross-organization access.

### Feature 2: Copyable Invite Onboarding
- Description: Owners/admins invite teammates through copyable links rather than
  email delivery.
- Acceptance Criteria:
  - [ ] Owners/admins can create invite links for their organization.
  - [ ] Invite previews show organization/team/role without exposing private
        tenant data beyond the invite target.
  - [ ] Invite acceptance can create a new user and membership.
  - [ ] A signed-in user can accept an invite without creating a second account.
  - [ ] Expired, accepted, revoked, malformed, or cross-tenant invites fail with
        explicit errors.

### Feature 3: Protected App Shell
- Description: The app provides login, signup, invite, guide, and protected
  builder routes.
- Acceptance Criteria:
  - [ ] `/login` and `/signup` are reachable while signed out.
  - [ ] `/invite/[token]` previews and accepts valid invite links.
  - [ ] `/builder` requires a valid access token or successful refresh.
  - [ ] Authenticated users are redirected away from login/signup to builder.
  - [ ] `/guide` is reachable from the builder header and while signed out.

### Feature 4: Resource Writes
- Description: Users can create resources and add new immutable versions from
  the builder.
- Acceptance Criteria:
  - [ ] "New Resource" creates a skill, ruleset, or tool with initial content.
  - [ ] Tool resources validate JSON schema input before submission.
  - [ ] Editing resource content creates a new `ResourceVersion`.
  - [ ] Previous versions remain unchanged and visible through the API.
  - [ ] The resource library refreshes after creation or version creation.

### Feature 5: Agent Writes and Pinning
- Description: Users can create agents, edit manifests, and pin exact resource
  versions.
- Acceptance Criteria:
  - [ ] "New Agent" creates an agent in the active organization/team context.
  - [ ] Side-panel edits save agent name, role, instructions, canvas metadata,
        compilation settings, and pins.
  - [ ] Adding a resource to an agent pins an exact `resourceVersionId`.
  - [ ] Removing or reordering pins saves the full intended pin set.
  - [ ] The canvas and side panel reflect saved state after each write.

### Feature 6: Compile Preview
- Description: Users can compile an agent and inspect the generated portable
  system prompt inside the builder.
- Acceptance Criteria:
  - [ ] Compile calls `POST /api/agents/{id}/compile/`.
  - [ ] The UI shows compiled prompt text, source version IDs, and timestamp.
  - [ ] Validation, auth, permission, and missing-pin errors appear in the
        compile panel without corrupting local builder state.

### Feature 7: Assisted Upgrades
- Description: Users can fetch outdated pin rows, inspect diffs, and apply
  selected upgrades.
- Acceptance Criteria:
  - [ ] Upgrade panel fetches rows from `GET /api/agents/{id}/upgrades/`.
  - [ ] Users can select one or more upgrades and apply them.
  - [ ] Applying upgrades updates only agent pins.
  - [ ] The agent and upgrade list refresh after successful application.
  - [ ] Stale upgrade targets surface `409` errors clearly.

### Feature 8: AI Draft Save
- Description: AI-generated drafts can become real Forge resources and agents.
- Acceptance Criteria:
  - [ ] Generated agent draft results can be saved through `POST /api/agents/`.
  - [ ] Generated draft resources are created before agent pins that reference
        them.
  - [ ] Targeted resource expansion continues to create a new immutable version.
  - [ ] Saved AI output appears in the library/canvas after refresh.

### Feature 9: In-App Guide and Human Docs
- Description: Users can open a concise "How to use Forge" page from the app.
- Acceptance Criteria:
  - [ ] `/guide` explains Forge as a builder, not a runtime.
  - [ ] `/guide` explains resources, versions, agents, pins, compiling, AI
        authoring, assisted upgrades, and current limitations.
  - [ ] Builder header links to `/guide`; guide links back to `/builder`.
  - [ ] Human docs and changelog are updated with the implemented flows.

## Integration Map
| Feature | Reads from | Writes to / Affects |
| --- | --- | --- |
| JWT Auth and Session Restoration | Django user credentials; refresh cookie | Access token state; authenticated API calls; protected-route behavior |
| Copyable Invite Onboarding | Organization, team, membership, invite token | User accounts; memberships; auth tokens; organization roster |
| Protected App Shell | Auth state; current user; memberships | Route redirects; active organization context |
| Resource Writes | Auth state; active organization/team; resource form data | Resources; immutable resource versions; library list; agent pin options; upgrade availability |
| Agent Writes and Pinning | Auth state; active organization/team; resource versions; existing agent manifest | Agent manifest; exact pins; canvas state; compile input; upgrade rows |
| Compile Preview | Agent manifest; pinned resource versions; auth/tenant permissions | Compiled prompt snapshot; compile preview panel |
| Assisted Upgrades | Agent pins; resource version history; auth/tenant permissions | Updated agent pins; upgrade panel state; compile inputs |
| AI Draft Save | AI authoring job results; active organization; resource creation APIs | New resources, resource versions, agents, pins, canvas state |
| In-App Guide and Human Docs | Product behavior; API contract; architecture notes | User understanding; maintainer docs; changelog |

## Implementation Tasks
1. [ ] Update backend dependencies and settings for JWT authentication
   (complexity: medium).
2. [ ] Add auth serializers, views, URLs, refresh-cookie helpers, and backend
   auth tests (complexity: high).
3. [ ] Add invite model, serializers, views, URLs, permissions, and backend
   invite tests (complexity: high).
4. [ ] Update `API.md` and `ARCHITECTURE.md` for JWT auth and invites
   (complexity: medium).
5. [ ] Add frontend auth token memory helper, auth API calls, auth Redux slice,
   and route guards (complexity: high).
6. [ ] Build `/login`, `/signup`, and `/invite/[token]` screens with MUI forms
   and validation messages (complexity: high).
7. [ ] Expand frontend API client/types for resource, agent, compile, upgrade,
   AI-save, and invite writes (complexity: high).
8. [ ] Add builder create-resource and create-agent flows (complexity: high).
9. [ ] Add editable side-panel save flows for agent manifests and resource
   version creation (complexity: high).
10. [ ] Add pin add/remove/reorder flows and canvas/resource-library refresh
    behavior (complexity: high).
11. [ ] Add compile preview panel behavior and tests (complexity: medium).
12. [ ] Wire upgrade fetch/apply behavior and tests (complexity: medium).
13. [ ] Add AI draft save behavior and tests (complexity: medium).
14. [ ] Add `/guide`, builder header guide link, and docs/changelog updates
    (complexity: medium).
15. [ ] Run backend, frontend, and manual QA verification across signup,
    invites, resource creation, agent creation, pinning, compile, upgrades, and
    guide navigation (complexity: high).

## Non-Goals
- No SMTP email delivery for invites in this phase.
- No per-organization LLM credential management.
- No generated-agent runtime or tool execution.
- No silent propagation of resource edits into existing agents.
- No `localStorage` or persistent JavaScript-accessible storage for JWTs.

## Questions/Clarifications Needed
- None. The auth approach, token storage, invite delivery method, builder write
  scope, docs, and testing direction are approved for implementation planning.
