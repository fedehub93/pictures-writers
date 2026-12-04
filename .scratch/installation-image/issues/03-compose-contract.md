# 03: The compose contract

**What to build:** `docker-compose.yml` becomes the canonical Installation: the application, a
PostgreSQL service, the media volume, a healthcheck and the environment shape. The same file
runs on a laptop, on a bare Host and as a Coolify Docker Compose resource, and a fresh stack
yields a healthy Installation with an empty, migrated database.

**Blocked by:** 02 (A release image that starts).

**Status:** done

**Production:** None; the existing application keeps running as it is.

- [x] `docker compose up` on a laptop yields a healthy Installation with an empty, migrated database.
- [x] The environment holds only the values that boot the container, and the file documents each one.
- [x] The media volume survives `docker compose down` and is never shared with another stack.
- [x] The healthcheck restarts the container when the application stops answering.

## Comments

**2026-12-04 — `417cebb4`**

Landed the compose contract:

- `docker-compose.yml` is now the canonical Installation. It runs a published commit tag, its own
  `postgres:18` with data on `<project>_db-data`, the `media` named volume at `/data/media`, and a
  healthcheck on `/api/health/`. The application container receives only the seven values that
  boot it; `DATABASE_URL` is derived from the `POSTGRES_*` values so the two cannot disagree.
  `COMPOSE_PROJECT_NAME` prefixes the containers and both volumes, which is the isolation boundary
  between Installations on one Host.
- `autoheal` (`willfarrell/autoheal:1.2.0`) restarts the `app` container when its healthcheck
  fails. Docker's restart policy only covers a process that exits, not one that hangs. It needs
  `/var/run/docker.sock`; the trade-off is documented.
- `installation.env.example` documents every value and `installation.env` is gitignored and
  excluded from the build context. The old test database moved to `docker-compose.test.yml` so the
  canonical file could take the `docker-compose.yml` name; `test:db:*`, `AGENTS.md` and the docs
  that named the old file are updated.
- `.github/workflows/image.yml` now starts the built image through the compose file on a fresh
  database the stack creates itself: it waits for healthy, checks `/api/health/`, `/` and applied
  migrations, writes a probe into `/data/media`, runs `down`, starts again and checks the probe is
  still there. The commit tag is published only after that. The new step runs on the next push to
  `master`; it could not be executed in this session.
- `docs/installations/compose-contract.md` is the new contract page; `release-image.md`, `README.md`
  and the self-hosting pages point at it. ADR-0049 records the decision and revises ADR-0032 for new
  Installations; the AGENTS.md deployment section now separates the compose contract from the
  Nixpacks application still serving production until the cutover.

Verification, local (Docker Desktop for Windows/amd64 running the published `linux/arm64` image
`b90fb019…` under emulation):

- `docker compose --env-file … up -d --wait`: db and app healthy; `/api/health/` 200; `/` 200
  (49,999 bytes, the neutral build page); 100 rows in `_prisma_migrations`.
- A file written to `/data/media` before `docker compose down` was still there after the next
  `up`. Both volumes were named `pw-contract-check_db-data` and `pw-contract-check_media`.
- Autoheal, with the shipped 300 s start period and `AUTOHEAL_*` values: after stopping the
  database, the app container was restarted at 11:46:01, 4 m 55 s after it started, and the autoheal
  log recorded `Container /pw-shipped-check-app-1 … found to be unhealthy - Restarting container`.
- `npm run lint` — 0 errors, 247 pre-existing warnings. `npm run typecheck` — pass.
  `npm run test:run` — 305 files, 2,728 tests passed. After the test database moved to its own
  Compose project, `settings-bootstrap.test.ts` re-ran against the new database: 2 tests passed.
  `npm run check:doc-citations` — 103 docs, 0 broken citations.
