# Tenancy

Forge supports organizations, teams, and memberships from the first release.
Every resource and agent belongs to an organization and can optionally be scoped
to a team.

## User Workflow

Users work inside one organization at a time. API responses only include records
the current user can access through organization membership and team scope.
All current non-health API routes require an authenticated user.

## Maintainer Notes

Backend views must filter querysets by membership. Service methods must receive
the acting user and reject cross-tenant operations before reading, mutating,
compiling, upgrading, or generating tenant-owned data.

## Relevant API Routes

- `GET /api/tenancy/context/`

The context endpoint returns the authenticated user's memberships. Each
membership includes the organization, optional team, and role so clients can
build organization and team context selectors from one response.

## Backend Modules

- `accounts.models.Organization`
- `accounts.models.Team`
- `accounts.models.Membership`
- `core.permissions.user_can_access_org`
