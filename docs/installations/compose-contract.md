# The compose contract

**Ticket:** `.scratch/installation-image/issues/03-compose-contract.md`
**Compose file:** `docker-compose.yml`
**Environment template:** `installation.env.example`
**Image:** `docs/installations/release-image.md`
**Date:** 2026-12-04

`docker-compose.yml` is the canonical Installation. It starts the application, the Installation's
own PostgreSQL and its own media volume, and it is the same file on a laptop, on a bare Host and as
a Coolify Docker Compose resource. The image it runs is built once per release in CI; the compose
file never builds from source.

```
app          the release image, migrations at start, port 3000
db           postgres:18, private to the stack, data on a named volume
autoheal     restarts the app when its healthcheck fails
volumes      db-data, media (both prefixed with the Compose project name)
```

## Starting an Installation

```bash
cp installation.env.example installation.env
# fill every value in installation.env, then
docker compose --env-file installation.env up -d --wait
```

`--wait` returns when the database and the application are healthy. On a fresh volume the
application applies every migration before it starts listening, so the first `up` takes longer than
the following ones. Watch it with:

```bash
docker compose --env-file installation.env logs -f app
```

The environment is passed explicitly with `--env-file`: the repository's `.env` is the local
development file, and Compose must never read it as an Installation's configuration.

## The environment

These are the values the stack reads from `installation.env`. The application container receives
only the ones that boot it: `DATABASE_URL` (derived from the three `POSTGRES_*` values),
`BETTER_AUTH_URL`, the five secrets, `INSTALLATION_SLUG` and the optional pump switch.
`COMPOSE_PROJECT_NAME`, `INSTALLATION_IMAGE` and `APP_PORT` are Compose inputs and never enter the
container. Everything that identifies the site (brand, Stripe, reCAPTCHA, crawl rules) lives in the
database and is edited from the backoffice; the canonical URL is recorded once by the first run and
read-only afterwards.

| Variable | Required | Meaning |
| --- | :---: | --- |
| `COMPOSE_PROJECT_NAME` | yes | The Compose project: names the containers and both volumes. The isolation boundary between Installations on one Host; every stack needs a name unique on that Host. Without it Compose falls back to the directory name. |
| `INSTALLATION_IMAGE` | yes | The published release tag, the full commit SHA. Never `latest`; a rollback changes this value. |
| `APP_PORT` | no | Host port published for the application. Default `3000`. A second stack on the same Host needs a different value; behind a reverse proxy or Coolify's Traefik the proxy reaches container port `3000` directly, so the mapping can be omitted. |
| `POSTGRES_USER` | yes | Role of the Installation's database. |
| `POSTGRES_PASSWORD` | yes | Password of that role. URL-safe characters only (the value is embedded in `DATABASE_URL`); `openssl rand -hex 24` is safe. |
| `POSTGRES_DB` | yes | Database name. The application's `DATABASE_URL` is derived from these three values. |
| `BETTER_AUTH_URL` | yes | The origin the site is served on, bare and with no trailing slash. It must equal the canonical URL recorded by the first run. |
| `BETTER_AUTH_SECRET` | yes | Better Auth sessions. |
| `SECRETS_ENCRYPTION_KEY` | yes | Decrypts `Integration.secretEncrypted`. |
| `AUTOMATION_CREDENTIALS_KEY` | yes | Decrypts legacy automation credentials. |
| `SCHEDULED_PUBLICATION_SECRET` | yes | Authenticates calls to the scheduler route. |
| `BOOTSTRAP_SECRET` | yes | The secret the operator enters into the first-run step. Only a caller holding it can attempt the first run; the step then refuses every later attempt once an administrator exists. |
| `INSTALLATION_SLUG` | no | Prefix of new media storage keys. Default `default`. |
| `SCHEDULER_PUMP` | no | Runs scheduled publication and automations inside the container. Default `on`; `off` leaves only the protected endpoints for an external trigger. |
| `SCHEDULER_PUMP_INTERVAL_MS` | no | How often the pump looks for due work, in milliseconds. Default `300000` (five minutes, the cadence of the external cron job it replaced). |

Values the image already provides and the compose file does not repeat:

| Variable | Value | Why |
| --- | --- | --- |
| `NODE_ENV`, `PORT`, `HOSTNAME` | `production`, `3000`, `0.0.0.0` | The runtime stage of the `Dockerfile`. |
| `MEDIA_STORAGE_LOCAL_ROOT` | `/data/media` | The media volume is mounted there. |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | embedded at build | Fleet-wide and stable across releases; a runtime value would change between two containers of the same image. |

Absolute links in emails, checkouts and the media address check read the canonical URL recorded
in the Installation's settings; no origin is baked into the image.

Until the reCAPTCHA Integration lands (ticket 13), the site key is read from `RECAPTCHA_SITE_KEY`
on the server. The compose file does not pass it, so a compose Installation has the captcha
disabled until that ticket; the Integration lands before the cutover (ticket 14).

## Redirects

The application config carries no redirects (installation-image, ticket 11): a redirect is a
decision about this Installation's URLs, so it belongs to the proxy in front of the container —
Coolify's Traefik in production, whatever fronts the stack on a bare Host. The rules to copy are
in the operations runbook, §13; nothing in the image, the compose file or `next.config.mjs` knows
an Installation's old paths.

## Scheduling

Scheduled publication and automations run inside the application container. A pump started from
the Next.js instrumentation hook evaluates cron triggers, drains due automation Steps, runs the
common scheduler worker and prunes terminal history every `SCHEDULER_PUMP_INTERVAL_MS` (five minutes
by default, the cadence of the external cron job it replaced). A new Installation therefore needs no
external cron and no third-party account.

`SCHEDULER_PUMP=off` turns the pump off; the protected `/api/scheduler/run/` and
`/api/automations/run/` endpoints keep working for a manual trigger. The history retention window
is a setting in the backoffice, 30 days by default. See `docs/scheduled-publication.md` and
`docs/automations.md`.

## Volumes and isolation

Both volumes are named and prefixed with the Compose project name (`COMPOSE_PROJECT_NAME`, or the
directory name when it is unset):

- `<project>_db-data` — the PostgreSQL data directory.
- `<project>_media` — uploaded files, mounted at `/data/media`.

`docker compose down` removes the containers and the network and keeps both volumes. Only
`docker compose down -v` deletes them. The media volume survives a redeploy, and a backup must
include it: the runbook's media backup procedure (`docs/self-hosting/08-operations-runbook.md`
§4bis.5) is the same procedure, with `<project>_media` as the volume name.

Two stacks share nothing except the image. Running a second Installation on the same Host means a
second `COMPOSE_PROJECT_NAME`, a second `installation.env` and a second stack; the project name
keeps their containers and volumes apart. Never reuse a project name for two Installations, and
give the second stack its own `APP_PORT` when both publish one. The full second-Installation
procedure is ticket 12.

The database publishes no port: only the application reaches it, on the stack's private network.

### An existing database

The stack creates its own PostgreSQL. An Installation that already has one — the cutover, or a
cluster that hosts several databases — points the application at it with a compose override and
skips the bundled service:

```yaml
# existing-db.yml
services:
  app:
    environment:
      DATABASE_URL: ${INSTALLATION_DATABASE_URL:?set the existing Installation's database URL}
```

```bash
docker compose -f docker-compose.yml -f existing-db.yml \
  --env-file installation.env up -d --no-deps app
```

`--no-deps` leaves the bundled `db` and `autoheal` services stopped; run `autoheal` explicitly if
the restart behaviour is wanted. The application still applies its migrations at start.

### Coolify

Coolify runs this same file as a Docker Compose resource; it sets the project name itself. The
Coolify path is exercised by tickets 12 and 14, not by this ticket's laptop run.

## Healthcheck and restart

The `app` healthcheck calls `/api/health/` with Node's `fetch` (the slim image has no `curl` or
`wget`) every 30 s, with a 300 s start period for the first migration run and 3 retries. The
endpoint also checks the database, so a database that stops answering marks the application
unhealthy.

A Docker restart policy only restarts a process that exits; it does not restart a container whose
healthcheck fails. The `autoheal` service watches containers labelled `autoheal=true` and restarts
this one when it becomes unhealthy. It is part of the stack because the ticket's contract is that a
hung application comes back without an operator. It needs `/var/run/docker.sock` to ask the daemon
for that restart.

## First boot

1. The database container starts and passes `pg_isready`.
2. The application starts `scripts/start-production.sh`, which retries `npx prisma migrate deploy`
   for about 2.5 minutes and then runs `next start`.
3. On an empty database every migration is applied; on a migrated one the step is a no-op.
4. `/api/health/` answers and the container becomes healthy.
5. The operator opens `/first-run/`, enters `BOOTSTRAP_SECRET`, the site name, the canonical URL
   (which must match `BETTER_AUTH_URL`), and the first administrator's name, email and password.
   The step creates the administrator through Better Auth, records the name and canonical URL,
   signs the operator in and opens the backoffice. Once an active administrator exists the step
   refuses every later attempt and redirects to sign-in.

The build baked a neutral home page, which the first run replaces with a layout-scoped
revalidation, as does the cutover (ticket 14) for an existing Installation adopting the image.
`sitemap.xml`, `llms*.txt` and `robots.txt` are generated per request from the Installation's
settings and published content, so they are already this Installation's from the first request.

## Operating

```bash
# status and logs
docker compose --env-file installation.env ps
docker compose --env-file installation.env logs --tail=200 app

# a psql shell on this Installation's database
docker compose --env-file installation.env exec db \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

# update or roll back: change INSTALLATION_IMAGE, then
docker compose --env-file installation.env pull
docker compose --env-file installation.env up -d --wait
```

The migration step stays backwards compatible (expand/contract): a rolling replacement spans two
containers. `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` stays stable across releases for the same reason.

## What the CI job proves

`.github/workflows/image.yml` starts the built image through this file, on a fresh database the
stack creates itself, and asserts that:

- the stack reaches healthy with an empty, migrated database;
- `/api/health/` and `/` answer;
- `_prisma_migrations` contains applied rows;
- a file written to `/data/media` before `docker compose down` is still there after the next
  `up`.

The published tag is pushed only after those checks pass. The compose file and the image have no
unit tests: this container job is their test.
