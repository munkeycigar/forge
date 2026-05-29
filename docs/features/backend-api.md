# Backend API

The backend scaffold provides the initial Django REST API surface for Forge.

## Current Routes

- `GET /api/health/` returns `{"status": "ok"}` and does not require
  authentication.

## Local Runtime

Docker Compose starts two services: `backend` for Django and `db` for
PostgreSQL. The backend reads PostgreSQL connection settings from environment
variables and serves API routes with canonical trailing slashes under `/api/`.
