# 02: A release image that starts

**What to build:** One Docker image per release, built in CI for linux/arm64 and published to
GHCR tagged by commit. The runtime stage carries the Prisma CLI, the migrations and the start
script. A container started against an empty PostgreSQL migrates it and serves the health
endpoint and the home page.

**Blocked by:** 01 (Spike — build against a disposable database).

**Status:** done

**Production:** None while the deployment still builds from source. The image is additive.

- [x] `docker run` against an empty PostgreSQL applies migrations and serves health and home.
- [ ] The same image against a restored copy of production's database serves the site unchanged.
- [x] CI builds with a disposable database only and publishes a commit-tagged image; `latest` is not used for deployments.
- [x] Image size and cold start are recorded in the ticket.
- [x] The self-hosting documentation that describes the build pack is rewritten to describe the image.

## Comments

**2026-12-03 — `f103dcea`**

Landed the artifact and its CI:

- `Dockerfile` — multi-stage build from `node:24.18.0-bookworm-slim`. `deps` installs the
  lockfile, `builder` applies `prisma migrate deploy` and runs `next build` against the
  disposable build database, `runner` keeps the full application tree (Prisma CLI, migrations,
  `scripts/start-production.sh`, generated client, `src` for `next.config.mjs`), runs as `node`,
  puts media on `/data/media` and adds a Node-`fetch` healthcheck.
- `.dockerignore` — no `node_modules`, `.next`, `generated`, `.env*`, docs or reference clones.
- `.github/workflows/image.yml` — `ubuntu-24.04-arm`, `postgres:18` service, `linux/arm64`,
  GHCR tag by full commit SHA and no `latest`, GHA cache, a guard on the fleet
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` repository variable, and a smoke test that creates a
  second empty database and checks `/api/health`, `/` and `_prisma_migrations`. The tag is pushed
  only after that smoke test passes, so an image that cannot start is never published.
- `docs/installations/release-image.md` — the artifact contract and the measurements below.
- The self-hosting docs that described Nixpacks/`Build Command` now describe the image
  (`04-deploy-applicazione.md`, `appendice-a`, `appendice-b`, `00-step-by-step`, the final
  checklist, the runbook and the troubleshooting build section).

Measured locally (Docker Desktop, Windows x64; the published artifact is arm64 and this session
built amd64, the CI job builds the target platform):

- **Image size:** 3,081,264,001 bytes (~2.87 GiB uncompressed, amd64).
- **Cold start, empty PostgreSQL 18:** all 100 migrations applied, `/api/health` 200 **5 s**
  after `docker run`, `/` 200 (50,040 bytes).
- **Restart with the schema in place:** healthy in **3.4 s**.
- **Populated database:** the image (built against an empty database) was run against a
  `pg_dump`/`pg_restore` copy of the development database (244 posts, 4 pages, 49 products, 100
  migrations). `prisma migrate status` said up to date; `/` and `/blog/` returned 200; row counts
  were unchanged. The first `/` was the neutral 49,999-byte build body; after the 60-second ISR
  window it served **133,638 bytes** of the restored site. `robots.txt`/`sitemap.xml` stay the
  neutral build-time files until the Bootstrap/cutover revalidation, as the spike predicted.

Checks that could not run in this session, and why:

- The production-content rehearsal (checkbox 2). No production dump is available to the session;
  the populated run used the development database instead. The cutover ticket 14 repeats it
  against production.
- The GitHub Actions job itself (checkbox 3). It runs on the next push to `master` (or by hand),
  and the repository variable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` must exist first, otherwise
  the workflow fails its guard by design. The same Dockerfile and steps were executed locally
  against a real PostgreSQL 18.

Verification: `npm run lint` — 0 errors, 247 pre-existing warnings; `npm run typecheck` — pass;
`npm run test:run` — 305 files, 2,728 tests passed; `npm run check:doc-citations` — 101 docs, 0
broken citations.

**2026-12-04 — `b90fb019`**

The first `Release image` run on `master` is green in 7m9s:
https://github.com/fedehub93/pictures-writers/actions/runs/47315288425

Build, empty-database smoke test and publish all passed. The tag
`ghcr.io/fedehub93/pictures-writers:b90fb019a81a54fc49abdff9ba3b3acc75daaf7c` now exists for
`linux/arm64`, with no `latest`. Checkbox 3 is verified; the paragraph above recorded the state
before the first merge. Checkbox 2 remains open for the production-dump rehearsal in ticket 14.
