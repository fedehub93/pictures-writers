# The release image

**Ticket:** `.scratch/installation-image/issues/02-release-image.md`
**Workflow:** `.github/workflows/image.yml`
**Dockerfile:** `Dockerfile`
**Date:** 2026-12-03

One image per release, built in CI on a native ARM runner against a disposable PostgreSQL and
published to GHCR tagged by commit. A container started against an empty database applies the
migrations itself and serves the health endpoint and the home page.

## What is published

| Item | Value |
| --- | --- |
| Registry | `ghcr.io/<OWNER>/pictures-writers` |
| Tag | the full commit SHA (`:${{ github.sha }}`) |
| Platform | `linux/arm64`, built on `ubuntu-24.04-arm` |
| `latest` | never published, never used in a deployment |
| Runtime | `next start` from the full application tree, not `output: "standalone"` |

A deployment names the commit it runs. A rollback is a tag change; nothing is rebuilt.

## The build contract

- The build runs on `ubuntu-24.04-arm` with a `postgres:18` service container named
  `pictures_writers_build`. That is the only database the job names: no Installation DSN is
  configured anywhere in the workflow.
- `Dockerfile` applies `prisma migrate deploy` and then runs `next build` against that service.
  The build therefore writes the neutral bootstrap rows (one `Settings`, one `Seo`, six
  `SocialChannel`) and no content.
- No per-Installation origin is baked. Absolute links in emails and checkouts read the canonical
  URL recorded in the Installation's settings at render. A build produces neutral pages; the
  Bootstrap step (ticket 05) supplies that URL and revalidates them.
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` comes from the repository variable of the same name. It is
  embedded in the build output and must stay the same across releases, or a Server Action issued
  by a previous container stops decrypting during a rolling update. The workflow refuses a
  missing or malformed value: before the first release, set
  **Settings → Secrets and variables → Actions → Variables** to `openssl rand -base64 32`.
- The job builds and loads the image, starts it against a second, empty database, and only then
  pushes the commit tag. An image that does not start is never published.
- `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are fixed build-only placeholders inside the
  Dockerfile. Next evaluates the auth singleton while collecting route configuration; no key is
  used and no request leaves the build. The Stripe client is built per request from the Integration
  row, so no Stripe value is needed at build time.

## The runtime contract

| Value | Where it comes from |
| --- | --- |
| `DATABASE_URL` | the Installation's PostgreSQL, at start |
| `BETTER_AUTH_URL` | the Installation's canonical origin |
| `BETTER_AUTH_SECRET`, `SECRETS_ENCRYPTION_KEY`, `AUTOMATION_CREDENTIALS_KEY`, `SCHEDULED_PUBLICATION_SECRET`, `BOOTSTRAP_SECRET` | the Installation's secrets; the last one guards the one-time first run |
| `MEDIA_STORAGE_LOCAL_ROOT` | `/data/media` by default, on a volume |
| `INSTALLATION_SLUG` | the Installation's key prefix; `default` when absent |
| `RECAPTCHA_SITE_KEY` | the Installation's site key, read on the server, until the reCAPTCHA Integration (ticket 13) |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | embedded in the image, not a runtime variable |

At start the container retries `npx prisma migrate deploy` for about 2.5 minutes, then runs
`next start`. The runtime stage carries the Prisma CLI and `prisma/migrations`. The process runs
as the `node` user. The Docker healthcheck calls `/api/health` with Node's `fetch`, because the
slim image has neither `curl` nor `wget`.

## Verification (local)

The published artifact is `linux/arm64`; this session built `linux/amd64` on Docker Desktop for
Windows because the ARM build is the CI runner's job. The Dockerfile, the build inputs and the
start path are the same.

| Measurement | Result |
| --- | --- |
| Image size | 3,081,264,001 bytes (~2.87 GiB uncompressed, amd64) |
| First start against an empty PostgreSQL 18 | 100 migrations applied; `/api/health` answered 200 **5 s** after `docker run`; `/` answered 200 (50,040 bytes) |
| Restart with the schema already in place | `/api/health` answered 200 in **3.4 s** |
| Image against a restored, populated database | `prisma migrate status`: up to date; `/` 200; `/blog/` 200; row counts unchanged |

The key result is the second database: the image was built against an empty database, then run
against a copy of a populated one. The build had baked a neutral home page, so the first request
returned a neutral ~50 KB body; after the page's 60-second ISR window it returned **133,638 bytes**
of the restored Installation's own home page, and `/blog/` returned 32,919 bytes. Nothing in the
image had to be rebuilt for that to happen. Row counts before and after the run were equal (244
posts, 4 pages, 49 products, 100 migrations).

The restored database was a copy of the development database available in this session, not
production's. The production-content rehearsal belongs to the cutover
(`.scratch/installation-image/issues/14-production-runs-the-image.md`); it has not been run.

Timings are from a local x64 machine with warm image layers, not the Hetzner CAX host. The CI job
prints the arm64 size and start time in its step summary on every release.

## What this image does not do yet

- The neutral home page, `sitemap.xml`, `llms.txt` and `llms-full.txt` stay baked
  until the first run (or the cutover's revalidate-all) refreshes them with a layout-scoped
  revalidation. This is why `sitemap.xml` is still the empty build-time document in this ticket's
  runs. `robots.txt` left this list when the crawl rules became a setting: it is generated on
  every request from the Installation's configuration. The first run is documented in
  `docs/installations/compose-contract.md`: open `/first-run/` and enter `BOOTSTRAP_SECRET`.
- The image keeps the full application tree. `output: "standalone"` is a later ticket; that is
  why it is ~2.9 GiB uncompressed.
- The compose contract is shipped: `docker-compose.yml` starts this image with its own PostgreSQL
  and media volume, and is the canonical Installation. See
  `docs/installations/compose-contract.md`. The CI smoke test starts the image through that file.

## Running it by hand

The canonical way to run an Installation is the compose file
(`docs/installations/compose-contract.md`). This single-container command is for debugging the
image without the stack.

```bash
docker run -d --name pw \
  -p 3000:3000 \
  -v pw-media:/data/media \
  -e DATABASE_URL='postgresql://postgres:postgres@db:5432/pictures_writers?schema=public' \
  -e BETTER_AUTH_URL='https://example.com' \
  -e BETTER_AUTH_SECRET='...' \
  -e SECRETS_ENCRYPTION_KEY='...' \
  -e AUTOMATION_CREDENTIALS_KEY='...' \
  -e SCHEDULED_PUBLICATION_SECRET='...' \
  ghcr.io/<OWNER>/pictures-writers:<COMMIT_SHA>

curl -fsS http://127.0.0.1:3000/api/health
```

On a database with no schema, the log shows every migration applied before `Ready`. On a
migrated database the same step is a no-op.

The operator-facing version of this page is `docs/self-hosting/04-deploy-applicazione.md`; the
Dockerfile walkthrough is `docs/self-hosting/appendice-b-dockerfile.md`.
