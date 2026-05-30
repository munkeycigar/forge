# Getting Started: From Zero to a Compiled Agent

This guide walks a brand-new team member through Forge end to end: start the app,
get into an organization, build a small library of versioned resources, compose
an agent that pins exact versions, and compile it into a portable system prompt.
It also covers assisted upgrades, AI-assisted authoring, and troubleshooting.

> **Forge is a builder, not a runtime.** It stores and compiles agent
> definitions and tool schemas. It never executes generated agents and never
> calls the tools you attach. "Compiling" produces a portable system prompt that
> you take to whatever orchestration layer actually runs the agent.

Throughout, the **builder UI** is where you *see* your library, canvas, manifest,
upgrade badges, and AI authoring panel. Several **write** actions
(saving a manifest, pinning a resource, previewing a compile, applying an
upgrade) are backed by the API but are **not yet wired into the UI**. Where that
is the case, this guide shows the exact API call to use. The UI surface for each
step is called out so you always know where to look.

---

## Prerequisites

- Docker and Docker Compose installed.
- A terminal with `curl` (the API examples use it). `jq` is optional but handy
  for reading JSON responses.
- For AI authoring (optional): a host-authenticated AI CLI on your machine
  (for example, the `claude` CLI you are already logged into). Forge shells out
  to it; it does not store API keys.

---

## 1. Start Forge

From the repository root:

```bash
docker compose up --build
```

This builds and starts three services (see `docker-compose.yml`):

| Service    | URL / address                       | Notes                                  |
| ---------- | ----------------------------------- | -------------------------------------- |
| Frontend   | `http://localhost:52144/builder`    | The visual builder (Next.js).          |
| Backend    | `http://localhost:52143/api/`       | Django REST API. All routes under `/api/`. |
| Health     | `http://localhost:52143/api/health/`| Public; returns `{"status":"ok"}`.     |
| PostgreSQL | `localhost:52145`                   | Database/user/password all `forge`.    |

The builder lives at **`/builder`**. Opening the site root (`/`) redirects there
automatically.

Confirm the backend is up before continuing:

```bash
curl http://localhost:52143/api/health/
# -> {"status": "ok"}
```

> **Note on URLs:** every API path ends with a trailing slash
> (`/api/agents/`, not `/api/agents`). Django enforces canonical trailing-slash
> URLs; calling a path without the slash can trigger a redirect that drops your
> request body. Always include the slash.

---

## 2. Get into an organization (and, optionally, a team)

Forge is **multi-tenant**. Every resource and agent belongs to an
**Organization**, and can optionally be scoped further to a **Team**. The API
only ever returns records your user can see through its memberships, and it
rejects cross-tenant reads and writes. In short:

- **Organization** — the top-level tenant boundary. Your library and agents live
  inside one.
- **Team** — an optional subdivision of an organization for narrower scoping.
- **Membership** — links *your user* to an organization (and optionally a team)
  with a **role**: `owner`, `admin`, `editor`, or `viewer`.

Forge does **not** have a self-serve sign-up / onboarding screen yet (see
`CLAUDE.qa.md`). Until it does, a workspace administrator seeds your account.
First create a login:

```bash
docker compose exec backend python manage.py createsuperuser
```

Then create an **Organization**, an optional **Team**, and a **Membership** that
links your user to that organization with a role. Use whichever of these fits
your setup:

- **Django admin** — visit `http://localhost:52143/admin/` (the superuser you
  just made can log in) and add the tenancy records there, if those models are
  registered in the admin.
- **Fixtures** — load a JSON/YAML fixture with
  `docker compose exec backend python manage.py loaddata <fixture>`.
- **Django shell** — `docker compose exec backend python manage.py shell` and
  create the records programmatically. The exact model and field names live in
  `backend/accounts/models.py` (`Organization`, `Team`, `Membership`).

Whichever path you choose, verify your context through the API. This endpoint
returns your memberships and is the source of truth for the organization and
team IDs you will need in later steps:

```bash
# Use the username/password you created above (HTTP Basic auth).
export FORGE_API="http://localhost:52143/api"
export FORGE_AUTH="-u yourusername:yourpassword"

curl $FORGE_AUTH "$FORGE_API/tenancy/context/"
```

Example response:

```json
{
  "memberships": [
    {
      "id": "…",
      "organization": { "id": "ORG_ID", "name": "Acme", "slug": "acme" },
      "team": null,
      "role": "owner"
    }
  ]
}
```

Copy the `organization.id` — referred to below as `ORG_ID`. If this list is
empty, your membership has not been created yet; revisit the seeding step.

> **Authentication for API calls:** all routes except `/api/health/` require an
> authenticated user. The examples use HTTP **Basic** auth (`-u user:pass`),
> which the API accepts alongside session auth. Browser sessions in the builder
> use session auth.

---

## 3. Create versioned resources

Resources are the reusable building blocks you compose agents from. There are
three **types**, and they all share the same versioned lifecycle:

| Type      | What it is                                                        | Where the content goes      |
| --------- | ---------------------------------------------------------------- | --------------------------- |
| `skill`   | A capability or instruction block the agent should follow.       | `body` (text)               |
| `ruleset` | Policies/guardrails the agent must obey.                          | `body` (text)               |
| `tool`    | A **schema only** description of a tool (name, description, params). | `schema` (JSON Schema)   |

> **Tools are schema-only.** Because Forge is a builder and not a runtime, a
> `tool` resource records *what a tool looks like* (its parameter JSON Schema) so
> it can be included in a compiled prompt. Forge never calls the tool.

Create a skill (this also creates its first immutable version, `version_number: 1`):

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/library/resources/" \
  -d '{
    "organization": "ORG_ID",
    "team": null,
    "resource_type": "skill",
    "title": "Test Authoring",
    "description": "Writes focused regression tests",
    "body": "Always write focused tests first.",
    "schema": {}
  }'
```

Create a tool — put the parameter schema in `schema` and leave `body` empty:

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/library/resources/" \
  -d '{
    "organization": "ORG_ID",
    "team": null,
    "resource_type": "tool",
    "title": "search_web",
    "description": "Look up a query on the web",
    "body": "",
    "schema": {
      "type": "object",
      "properties": { "query": { "type": "string" } },
      "required": ["query"]
    }
  }'
```

The response includes the resource `id` and a nested `latest_version`. **Note the
`latest_version.id`** — that version ID is what you pin onto an agent in step 5.

**In the UI:** the **Resource Library** (left column of `/builder`) lists and
searches all resources visible to you. Creating resources from the UI is not yet
wired, so use the API call above; the new resource appears in the library after
the builder reloads its data.

List everything you can see:

```bash
curl $FORGE_AUTH "$FORGE_API/library/resources/"
```

---

## 4. Edit a resource → a new immutable version

Resources are **immutable once created**. "Editing" a resource never changes an
existing version — it appends a **new** version. This is what keeps already-built
agents reproducible: they stay pinned to the exact version they referenced.

Add a new version to a resource (`RID` is the resource `id`):

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/library/resources/RID/versions/" \
  -d '{
    "body": "Always write focused tests first, then implement.",
    "schema": {},
    "change_summary": "Clarify testing order"
  }'
```

The response is the new version with `version_number: 2`. Existing agents that
pinned `version_number: 1` are **unchanged** — they keep pointing at v1 until you
explicitly upgrade them (step 7).

View the full version history (newest first):

```bash
curl $FORGE_AUTH "$FORGE_API/library/resources/RID/versions/"
```

---

## 5. Compose an agent on the canvas

An **agent** is a manifest: a name, a `role` (who the agent is), `instructions`
(what it should do), and a set of **pins** — each pin references one **exact
resource version**. The manifest also carries canvas layout metadata and
compilation settings.

**In the UI** (`/builder`):

- The **canvas** (center) renders the selected agent and its attached resources
  as a React Flow graph. Selecting a node highlights it.
- The **side panel** (right) is a **read-only manifest inspector** — it shows the
  agent's role, instructions, and pinned resources for the selected agent/node.
- Header chips show live counts: `N resources`, `N agents`, `N upgrades`.

Editing role/instructions, attaching resources, and pinning versions from the UI
are **not yet wired**, so perform these through the API. Create an agent that
pins the resource version from step 3/4 (`VERSION_ID` is a
`latest_version.id` / version `id`):

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/agents/" \
  -d '{
    "organizationId": "ORG_ID",
    "teamId": null,
    "name": "Review Agent",
    "role": "You review code.",
    "instructions": "Focus on correctness and missing tests.",
    "pins": [
      { "resourceVersionId": "VERSION_ID", "sortOrder": 0 }
    ],
    "canvas": { "nodes": [], "edges": [] },
    "compilationSettings": { "includeToolSchemas": true }
  }'
```

- **Pinning exact versions:** each entry in `pins` references a
  `resourceVersionId` (a *version*, never just a resource). `sortOrder`
  determines the order resources appear in the compiled prompt and defaults
  to `0`.
- **`compilationSettings.includeToolSchemas`:** when `true`, attached `tool`
  resources' schemas are included in the compiled prompt.

Edit role, instructions, or the pin set later with `PATCH`. **If you send
`pins`, the entire pin set is replaced** (so include every pin you want to keep):

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X PATCH "$FORGE_API/agents/AGENT_ID/" \
  -d '{
    "instructions": "Focus on correctness, security, and missing tests.",
    "pins": [ { "resourceVersionId": "VERSION_ID", "sortOrder": 0 } ]
  }'
```

The agent now appears on the canvas and in the side-panel inspector after the
builder reloads.

---

## 6. Compile the manifest into a portable system prompt

Compiling resolves **only the pinned versions**, in deterministic order, into a
single portable system prompt. The same manifest and the same pinned versions
always produce the same output. The backend also persists a compiled-prompt
snapshot for the record.

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/agents/AGENT_ID/compile/" \
  -d '{}'
```

Response (`201`):

```json
{
  "agentId": "AGENT_ID",
  "compiledPrompt": "# Agent\nName: Review Agent\n\n# Role\nYou review code.\n…",
  "sourceVersionIds": ["VERSION_ID"],
  "compiledAt": "2026-05-30T00:00:00Z"
}
```

**Where to read the output:** the portable prompt is the `compiledPrompt` field
of the response. `sourceVersionIds` records exactly which resource versions went
into it. To print just the prompt:

```bash
curl -s $FORGE_AUTH -X POST "$FORGE_API/agents/AGENT_ID/compile/" -d '{}' \
  | jq -r '.compiledPrompt'
```

Take that text to your downstream orchestration layer. (A compile **preview** in
the UI is planned but not yet wired, so read the prompt from this response.)

---

## 7. Assisted upgrades (move a pin from vX to vY)

Because agents stay pinned to exact versions, they don't drift when you publish a
new version of a resource (step 4). Forge detects that drift and lets you upgrade
**explicitly**.

**Read the outdated pins** for an agent:

```bash
curl $FORGE_AUTH "$FORGE_API/agents/AGENT_ID/upgrades/"
```

Each row tells you which pin is behind and includes a diff from the pinned
version to the latest:

```json
[
  {
    "pinId": "PIN_ID",
    "resourceId": "RID",
    "currentVersionId": "V1_ID",
    "latestVersionId": "V2_ID",
    "resourceName": "Test Authoring",
    "resourceType": "skill",
    "diff": {
      "fromVersion": 1,
      "toVersion": 2,
      "summary": "Clarify testing order",
      "unifiedDiff": "--- v1\n+++ v2\n@@ -1 +1 @@\n-Always write focused tests first.\n+Always write focused tests first, then implement.\n"
    }
  }
]
```

**In the UI:** the header shows an **`N upgrades`** chip (highlighted when there
are any), and the **Upgrade panel** (bottom of the right column) lists outdated
pins with an **expandable diff preview** (the `unifiedDiff` above). Reading the
badge and previewing the `vX → vY` diff is how you decide whether to upgrade.

**Apply** the upgrade(s). Each target must be a **newer** version of the **same**
resource as the current pin:

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/agents/AGENT_ID/upgrades/apply/" \
  -d '{
    "upgrades": [
      { "pinId": "PIN_ID", "targetVersionId": "V2_ID" }
    ]
  }'
```

The response returns the agent's updated pin set. Applying upgrades from the UI
is not yet wired, so use this call; the upgrade badge clears after the builder
reloads. (A stale or non-newer target is rejected with `409`.)

---

## 8. AI-assisted authoring (optional)

Forge can draft agents and expand resources for you using a
**host-authenticated CLI provider** (configured by `AI_CLI_COMMAND`). The output
is always treated as a **validated draft** — and, to be explicit, **Forge never
executes generated agents**.

> **Configure a provider first.** The default Compose config sets
> `AI_CLI_COMMAND` to a placeholder (`echo {}`), which produces empty output and
> makes AI jobs **fail validation**. Point it at a real CLI before using these
> endpoints, then restart the backend:
>
> ```bash
> AI_CLI_COMMAND='claude -p' AI_CLI_TIMEOUT_SECONDS=90 docker compose up --build backend
> ```

**Generate a draft agent from intent:**

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/ai/generate-agent/" \
  -d '{
    "organization": "ORG_ID",
    "intent": "Review pull requests for correctness and missing tests."
  }'
```

On success the job's `result` holds a draft manifest (`title`, `role`,
`instructions`, `resources`) for you to review and then create as a real agent
(step 5). It does not auto-create the agent.

**Expand an existing resource:**

```bash
curl $FORGE_AUTH -H "Content-Type: application/json" \
  -X POST "$FORGE_API/ai/expand-resource/" \
  -d '{
    "resource": "RID",
    "instruction": "Add test-review guidance."
  }'
```

On success this creates a **new immutable version** of that resource
(`result.newVersionId`, `result.newVersionNumber`) — exactly like a manual edit,
so prior versions and any agents pinned to them are untouched.

**Check job status** (jobs run synchronously in v1, so the POST already returns
the outcome, but you can re-read it):

```bash
curl $FORGE_AUTH "$FORGE_API/ai/jobs/JOB_ID/"
```

`status` is one of `queued`, `running`, `succeeded`, or `failed`. If the provider
fails, times out, or returns malformed/incomplete output, the job is `failed`
with `result: null` and **nothing is mutated**.

**In the UI:** the **AI authoring panel** (top of the right column) submits
these generate/expand jobs and shows their results.

---

## 9. Troubleshooting

- **The builder isn't interactive / the page is blank or errors on `/builder`.**
  Make sure the frontend dependencies are installed. `docker compose up --build`
  installs them into the `frontend_node_modules` volume; if you run the frontend
  directly instead, run `npm install` in `frontend/` first. If the volume is
  stale after a dependency change, remove it and rebuild:
  `docker compose down -v && docker compose up --build`.
- **Opening `/` shows the builder.** Expected — the app root redirects to
  `/builder`.
- **`401 Unauthorized` from the API.** Every route except `/api/health/`
  requires authentication. Pass credentials (`-u user:pass`) and make sure the
  user exists (`createsuperuser`).
- **`403 Forbidden`.** You're authenticated but not a member of that
  organization/team. Add a `Membership` (step 2) and re-check
  `GET /api/tenancy/context/`.
- **`404` for a resource or agent you expected to see.** Tenant scoping hides
  records outside your memberships. Confirm you're using an `ORG_ID` from your
  own `tenancy/context` response.
- **`409` when applying an upgrade.** The `targetVersionId` isn't a newer version
  of the same resource as the pin. Re-read `GET /api/agents/{id}/upgrades/` and
  use the `latestVersionId` it reports.
- **AI jobs come back `failed` with `result: null`.** `AI_CLI_COMMAND` is the
  placeholder (`echo {}`) or points at a CLI that isn't authenticated/returning
  valid JSON. Set a real provider command and `AI_CLI_TIMEOUT_SECONDS`, then
  restart the backend (step 8).
- **Requests redirect or lose their body.** You probably dropped a trailing
  slash. Always call paths with the slash (e.g. `/api/agents/`).
- **`/admin/` sends you to a login page.** Create a superuser first:
  `docker compose exec backend python manage.py createsuperuser`.

---

## What's API-driven today vs. wired in the UI

The current builder **reads and displays** your library, agents, manifests,
upgrade rows, and AI authoring results. These **write** actions are
backend-supported but are performed via the API (as shown above) until the UI
wiring lands:

- Saving a manifest / editing role, instructions, and pins.
- Attaching and pinning resources on the canvas.
- Previewing a compile.
- Fetching and applying upgrades.

---

## Reference

- **API contract:** `API.md` (every endpoint, request/response shape, and the
  error model).
- **Architecture:** `ARCHITECTURE.md` (data model, request flow, conventions).
- **QA routes & setup:** `CLAUDE.qa.md`.

### Endpoint quick reference

| Method     | Path                                    | Used in step |
| ---------- | --------------------------------------- | ------------ |
| GET        | `/api/health/`                          | 1            |
| GET        | `/api/tenancy/context/`                 | 2            |
| GET/POST   | `/api/library/resources/`               | 3            |
| GET/POST   | `/api/library/resources/{id}/versions/` | 4            |
| GET/POST   | `/api/agents/`                          | 5            |
| GET/PATCH  | `/api/agents/{id}/`                     | 5            |
| POST       | `/api/agents/{id}/compile/`             | 6            |
| GET        | `/api/agents/{id}/upgrades/`            | 7            |
| POST       | `/api/agents/{id}/upgrades/apply/`      | 7            |
| POST       | `/api/ai/generate-agent/`               | 8            |
| POST       | `/api/ai/expand-resource/`              | 8            |
| GET        | `/api/ai/jobs/{id}/`                    | 8            |
