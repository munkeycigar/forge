# Deploying Forge (Cloudflare + localhost:9800)

This guide deploys Forge to a single host and exposes it at
`https://forge.leorey.es` through a Cloudflare Tunnel. There are no public
inbound ports — Cloudflare reaches the app over the tunnel at `localhost:9800`.

## Topology

```
Browser ──HTTPS──> Cloudflare edge ──tunnel──> localhost:9800 (frontend, Next.js)
                                                     │  proxies /api/*
                                                     ▼
                                              backend (Django) ──> Postgres
```

The Next.js frontend is the only public surface. It serves the builder UI and
proxies `/api/*` to the internal Django backend, so the browser only ever talks
to `forge.leorey.es` (same-origin cookies, no CORS in the browser path).

## 1. Configure the environment

```bash
cp .envs/.prod.env.example .envs/.prod.env
python -c "import secrets; print(secrets.token_urlsafe(64))"   # paste into DJANGO_SECRET_KEY
```

Edit `.envs/.prod.env` and set, at minimum:

- `DJANGO_SECRET_KEY` — the generated random string
- `POSTGRES_PASSWORD` — a strong database password
- `FORGE_ADMIN_USERNAME` / `FORGE_ADMIN_PASSWORD` — your production login

`.envs/.prod.env` is gitignored; never commit it. The admin account is the
**source of truth in this file** — change the password here and redeploy to
rotate it. The local-dev `forge / forge` account is never created in production
(the dev seed refuses to run with `DEBUG` off), and the dev hint on the login
page is hidden in the production build.

## 2. Start the stack

```bash
docker compose -f docker-compose.prod.yml --env-file .envs/.prod.env up -d --build
```

On start the backend runs migrations, then `bootstrap_user` provisions the admin
account + organization from the env file (and seeds the starter library unless
`FORGE_SEED_STARTER=false`). The frontend binds to `127.0.0.1:9800`.

Verify locally on the host:

```bash
curl -s localhost:9800/api/health/      # {"status":"ok"}  (proxied to the backend)
```

## 3. Point Cloudflare at it

Create a Cloudflare Tunnel (Zero Trust → Networks → Tunnels) and add a public
hostname mapping `forge.leorey.es` to `http://localhost:9800`. With `cloudflared`
running on the host, the equivalent `config.yml` ingress is:

```yaml
tunnel: <your-tunnel-id>
credentials-file: /root/.cloudflared/<your-tunnel-id>.json
ingress:
  - hostname: forge.leorey.es
    service: http://localhost:9800
  - service: http_status:404
```

Then browse to `https://forge.leorey.es` and sign in with your
`FORGE_ADMIN_USERNAME` / `FORGE_ADMIN_PASSWORD`.

## Operations

- **Django admin / API (operator only):** exposed on `127.0.0.1:9801` (not
  public). Reach it over SSH, e.g. `ssh -L 9801:localhost:9801 host` then open
  `http://localhost:9801/admin/`.
- **Rotate the admin password:** edit `FORGE_ADMIN_PASSWORD` in `.envs/.prod.env`
  and re-run the `up -d` command; `bootstrap_user` updates it on boot.
- **Logs:** `docker compose -f docker-compose.prod.yml logs -f backend frontend`
- **Update:** pull changes and re-run the `up -d --build` command. Postgres data
  persists in the `forge_prod_pgdata` volume.

## Notes

- The backend uses Django's `runserver --insecure` for simplicity. For higher
  traffic, switch to Gunicorn + WhiteNoise (add the dependency and change the
  backend `command`); nothing else in the topology changes.
- Cloudflare terminates TLS. The backend trusts `X-Forwarded-Proto` and marks
  session/CSRF cookies `Secure` via `DJANGO_SECURE_PROXY_SSL_HEADER` and
  `DJANGO_SECURE_COOKIES` (set in `docker-compose.prod.yml`).
