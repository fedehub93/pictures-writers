# A released image that installs an Installation

Status: ready-for-agent

Supersedes `.scratch/provisioning/spec.md`, which stays as the reference for the whole
programme. This spec is the first block of it: the artifact, the runtime contract and the
first-run experience. The Control plane is out of scope.

## Problem Statement

Creating a new Installation today is a terminal job. The repository must be cloned on the
host, Coolify must build it from source with that Installation's environment variables and
with its database reachable during `next build`, the first backoffice user must be inserted
with SQL (production's first admin came from a dump), public sign-up is open on every fresh
database, and two external cron-job.org jobs must be configured by hand or publishing and
automations silently never run. Every installation therefore costs a build, a manual step
and a small pile of knowledge that exists only in the operator's head.

The consequence is that a second Installation is an afternoon of work with several ways to
end up subtly wrong: a build that failed halfway, a site whose password-reset emails link to
another domain, a site whose `robots.txt` belongs to the previous customer, an admin who
never got created.

## Solution

Ship one image per release, built in CI with no Installation database, and make every
per-Installation value arrive at runtime. A new Installation is then a `docker compose` stack
that pulls a published tag and starts: the container migrates its own database, the operator
opens the site in a browser, a first-run step creates the backoffice admin and records the
canonical URL, and the site is live. Scheduled publication and automations run inside the
container, so there is no external cron to configure. The brand, the canonical URL, the
payment and captcha providers and the crawl rules all come from the Installation's own
database, edited from its backoffice.

The trade-off is accepted: the first request to a route after a release pays a render instead
of reading HTML the build produced, and the image carries a neutral home page that the first
run replaces. In exchange a release is built and tested once, a new Installation is seconds
of container start rather than minutes of compilation, and a rollback is a tag change.

## User Stories

1. As an operator, I want to create a new Installation by starting a container from a published image, so that the host needs neither the repository nor a Node toolchain.
2. As an operator, I want the same image to run every Installation, so that a release is tested once and shipped everywhere.
3. As an operator, I want the image built with a disposable database and never a customer's, so that a release does not depend on any site being online.
4. As an operator, I want one compose file that starts the application, its PostgreSQL and its media volume, so that a single file is the whole installation contract.
5. As an operator, I want the same compose file to run on my laptop and on the host, so that what I test locally is what gets deployed.
6. As an operator, I want the container to apply its own migrations on start, so that a new Installation needs no manual database step.
7. As an operator, I want to know which image tag each Installation runs, so that support starts from a reproducible artifact.
8. As an operator, I want to roll back by changing a tag, so that a bad release costs minutes instead of a rebuild.
9. As an operator, I want a written runbook for a second Installation on the same host, so that isolation is a documented procedure and not a memory.
10. As an operator, I want each Installation to have its own database, database role and media volume, so that one site's bug or data never reaches another.
11. As an operator, I want the backoffice to be the only place per-site values are edited, so that changing a domain, a key or a crawl rule never needs a deploy.
12. As an operator, I want the environment to hold only the values that make the container boot, so that the `.env` stays small, auditable and identical in shape across Installations.
13. As an operator, I want to stop relying on cron-job.org, so that a new Installation needs no third-party account.
14. As an operator, I want a way to turn the in-container scheduler off, so that I can run it elsewhere if the deployment ever changes shape.
15. As a visitor, I want pages of the Installation I am on to be served from cache, so that a release does not make the site slow.
16. As a visitor, I want absolute links in emails and checkouts to point at this Installation's domain, so that I never land on a different site.
17. As a visitor, I want `robots.txt`, `sitemap.xml` and `llms.txt` to describe the site I am on, so that search engines and AI assistants index the right site.
18. As a visitor, I want the first request after a deploy to still return a complete page, so that a cold cache is a latency cost and never a broken page.
19. As an admin, I want the first backoffice user created from the browser, so that a new Installation needs no SQL and no terminal.
20. As an admin, I want the first-run step to stop working once it has succeeded, so that nobody can create a second admin through it later.
21. As an admin, I want public sign-up closed, so that a freshly created Installation is not open to the world.
22. As an admin, I want invitations to remain the only other way in, so that team access still works.
23. As an admin, I want the canonical URL recorded once and read-only afterwards, so that no page can disagree with the domain the Installation is served on.
24. As an admin, I want to edit the robots rules from a form, so that I can block a path without hand-writing a file and without breaking its syntax.
25. As an admin, I want the AI crawler allowlist to be a default I can change, so that being citable by AI engines is a decision, not a hardcoded policy.
26. As an admin, I want the sitemap generated from published content, so that it cannot drift from the site.
27. As an admin, I want `llms.txt` and `llms-full.txt` generated from settings and published content, so that they carry this Installation's name and links and no other customer's copy.
28. As an admin, I want to configure Stripe from the backoffice, so that each Installation sells through its own account.
29. As an admin, I want to configure reCAPTCHA from the backoffice, so that form protection needs no rebuild.
30. As an admin, I want the shop to degrade cleanly when Stripe is not configured, so that the rest of the site still works.
31. As an admin, I want the brand defaults to be neutral, so that a new Installation carries no trace of another customer.
32. As an admin, I want the contact email, locale, country and organisation data to come from settings, so that the site's metadata is mine and not the template's.
33. As an admin, I want scheduled posts and automations to run without configuring an external cron, so that publishing works out of the box.
34. As an admin, I want the scheduler to be safe while two containers overlap during a deploy, so that no publication or email happens twice.
35. As an admin, I want a cron automation to fire once even if two ticks overlap, so that a run is never duplicated.
36. As an admin, I want terminal scheduler and automation history pruned after a window I can set, so that the tables do not grow forever.
37. As a shop customer, I want checkout to complete and land on a confirmation page, so that my purchase is confirmed and not a blank screen.
38. As a developer, I want the public site to build without any site database, so that CI never needs a customer's database.
39. As a developer, I want the image to be the artifact under test, so that "works locally" and "works on the host" mean the same thing.
40. As the future Control plane, I want a new Installation to be one compose resource plus one first-run call, so that provisioning is orchestration and not a second implementation.

## Implementation Decisions

**The artifact**

- One image per release, `linux/arm64`, built in CI (GitHub Actions, native ARM runner) from
  the repository, tagged by commit and pushed to GHCR. `latest` is not used for deployments.
- The build runs against a disposable, migrated PostgreSQL, never an Installation database.
  Prerendering therefore produces only neutral pages; `generateStaticParams` yields no slugs
  and content routes render on demand through the existing ISR (`dynamicParams`, `revalidate`).
- `robots`, `sitemap` and `llms` metadata routes are built from the neutral database and
  refreshed by the layout-scoped revalidation at Bootstrap, so no file served after Bootstrap
  belongs to another Installation. The spike showed they do not need to be request-time
  unconditionally: `docs/installations/spike-disposable-build-database.md`.
- The neutral home page baked at build is invalidated by the first run, and by the existing
  revalidate-all operation when an existing Installation adopts the image.
- `output: "standalone"` is deliberately **not** enabled in this block: with standalone,
  `next start` is no longer supported and the current deployment would break the moment the
  change merges. It becomes its own ticket after the cutover.
- The image keeps the existing start script: retry migrations, then start the server. The
  Prisma CLI and migrations ship in the runtime stage.

**The installation contract**

- `docker-compose.yml` in the repository is the canonical Installation: the application, a
  PostgreSQL service, a named media volume, a healthcheck on the existing health endpoint.
  Coolify consumes it as a Docker Compose resource; a bare host consumes the same file.
- The environment holds only values that boot the container: database URL, Better Auth secret,
  secrets encryption key, automation credentials key, scheduler secret, installation slug and
  the Better Auth base URL. Everything that identifies the site is in the database.
- One PostgreSQL cluster may host several Installations, each with its own database and role;
  each Installation has its own media volume. Nothing is shared except the image.

**Runtime configuration**

- The canonical URL is a settings value written once at the first run, read-only in the
  backoffice. Server code uses it for absolute URLs; browser code uses relative URLs, so the
  tRPC client and the auth client work on any domain with no environment variable.
- The Better Auth base URL remains an environment value because the auth instance is built at
  module load, before any database read. It must equal the recorded canonical URL; the first
  run refuses an origin that does not match it.
- Non-secret public values needed by the browser (the Stripe publishable key, the reCAPTCHA
  site key) are resolved on the server during render and passed down as props. They never come
  from a public environment variable.
- Stripe and reCAPTCHA become Integration providers, built on the existing descriptor
  mechanism (config schema, secret fields, readiness, public-site revalidation). The secret key
  and webhook secret are stored secrets; the publishable key and site key are configuration.
  No change to the generic Integration CRUD, schema or admin surface.
- A save that affects the public site revalidates it, as the existing GTM provider already does.

**First run**

- A browser step creates the first backoffice user through Better Auth's own API, assigns the
  admin role, records the canonical URL and then refuses every further attempt. Refusal is
  judged by the existence of an active admin, not by a flag that can be reset.
- The step is guarded by a secret only the operator (or the future Control plane) holds.
- Public sign-up is disabled in both auth configurations. Invitations remain the only other
  way in. The invitation gate in the auth hooks must be verified before the first run is built
  on it: as written it appears to cancel creation when a pending invitation exists, which is
  the opposite of the intent.

**Scheduling without an external cron**

- The recurring pump moves inside the application process, started from the Next.js
  instrumentation hook, on by default and switchable off with one environment variable. It
  reuses the existing due-work functions: cron-trigger evaluation, automation step draining and
  scheduled-action execution.
- The pump has an immediate first tick, a private global handle so a second start is a no-op, an
  unref'd timer, and per-tick error isolation, exactly like the development pump it is promoted
  from.
- Safety under two overlapping containers is already provided by the existing leases and
  `FOR UPDATE SKIP LOCKED` claims; the pump does not assume it is the only process.
- Cron-trigger evaluation gains an idempotency key derived from the automation and the
  scheduled interval window, so two ticks inside the same window collapse into one run. This is
  the one correctness gap that the faster internal tick exposes.
- The pump also prunes terminal scheduler and automation history older than a retention window
  held in settings, in bounded batches.

**Crawl and discovery files**

- `sitemap.xml` is generated from published content only; no brand-specific static entries, no
  free text.
- `llms.txt` and `llms-full.txt` are generated from settings and published content. In this
  block there is no editor and no free-text field: the sections that are hardcoded brand copy
  today become generated.
- `robots.txt` is generated from a validated configuration in settings: disallow rules, an AI
  crawler policy (allowlist or blocklist, seeded with the crawlers the site allows today), a
  sitemap switch, and an optional extra block of raw lines. The extra block is parsed on save
  and rejected if it contains anything outside the robots grammar, so the rendered file can
  never be malformed.

**Brand and naming**

- The product is renamed at the package, README and documentation level; the GitHub remote is
  not renamed in this block, to keep existing links and the Coolify git integration working.
- The first-site identity moves into settings in slices, each deploy-safe: contact email,
  locale, default country, organisation JSON-LD, logo through media, then the removal of the
  constants and the brand assets from the public directory, then a CI guard that fails if the
  old brand reappears in source, schema, public assets or the Next config.
- The brand redirects leave the Next config only after the proxy serves them.
- Two rules hold for every ticket: seed the replacement before deleting the constant, and never
  merge a deletion and its replacement in the same deploy.

**Where the work is not**

- No data-model change is required for the image, the canonical URL, the first run, the pump or
  the crawl configuration beyond the new settings fields and the retention setting.
- No new migration strategy: the existing expand/contract discipline stays, because the same
  image runs against every Installation and a rolling replacement spans two containers.

## Testing Decisions

**What makes a good test here**

Only externally observable behaviour: an HTTP response, a rendered file, a row that did or did
not get written, a container that did or did not start. No test asserts an internal call
order, a private helper, or that a particular file exists. A guard test that scans source
text is acceptable only where the property is textual by nature (no per-installation public
environment variable, no brand string), following the existing guard-test precedent in the
media module.

**Seam 1 — in process (existing)**

The exported route and metadata functions (first run, scheduler pump, robots, sitemap, llms)
and the backoffice procedures, exercised against the disposable test database. Prior art: the
route tests for the scheduler and automation pumps, the scheduler runner suite (claims,
leases, retries, idempotency, fault isolation), and the integration descriptor tests.

Covered here: the first run creates an admin and refuses a second; sign-up is refused while an
invitation still works; robots renders valid output for a given configuration and rejects an
invalid extra block; sitemap and llms reflect only published content; the Stripe and reCAPTCHA
descriptors report not-configured, disabled and ready states; the pump runs both due-work
kinds, survives a failing tick, collapses two overlapping cron ticks into one run and prunes
terminal history.

**Seam 2 — container (new, highest)**

A CI job boots the built image twice, against two empty databases and two site origins, runs
the first-run step on both, and asserts that each serves its own name, canonical URL, robots,
sitemap and llms content, that neither sees the other's rows, and that the health endpoint
answers. The same job asserts that the build itself never needed a site database.

This is the only test that can demonstrate the claim the whole block exists for: two copies of
one image behave as two unrelated CMSes. It is a script, not a unit test, and it runs against
the published artifact rather than a source tree.

**Everything else**

No new unit seams and no new Prisma mock layer: the existing test database is the seam.
The image and the compose file are not unit-tested; the container job is their test.

## Out of Scope

- The Control plane, the Tenant registry, billing, quotas beyond the existing media quota and
  installation lifecycle (suspend, delete).
- `output: "standalone"` and its image-size optimisation.
- Cache Components / Partial Prerendering, and any multi-replica cache handler.
- Subscriptions, Stripe prices, customer portal, refunds, and linking a purchase to the Order
  model. This block keeps the existing single-product hosted checkout and makes it work.
- A `llms.txt` editor or free-text field.
- The captcha policy of the internal form engine: which forms require it, which variant, the
  score threshold and the failure behaviour. The keys' home is in this block; the policy is not.
- Renaming the GitHub remote, URL-prefixed locales, S3/R2 storage drivers and migrating the
  media of the first Installation.

## Further Notes

- **This spec revises ADR-0036's completion criterion.** The ADR promises a build with no
  database at all; this block promises a build with a **disposable** database and never a
  site's. The revision must be recorded in the ADR, with the reason: keeping the current
  rendering model avoids adopting Cache Components in the same breath as the multi-installation
  change, and nothing in the image then belongs to a specific Installation.
- **Deploy discipline.** Coolify auto-deploys on push, so every ticket must be deploy-safe on
  its own, and each ticket states what changes in production and how to undo it. One branch
  per ticket, merged to the trunk; only the cutover is an atomic branch of a few days, merged
  with a proven rollback.
- **Order.** Spike → image and compose → canonical URL → first run → scheduling → Stripe
  (own spec: `.scratch/stripe-integration/spec.md`) → robots → identity settings → generated
  sitemap and llms → brand out of code → **second Installation** → reCAPTCHA keys → **cutover** →
  standalone. The brand comes before the second
  Installation because a site handed to a customer cannot carry another customer's identity.
  The second Installation comes before the cutover because it is the cheapest proof that the
  artifact is isolated; touching production after that proof, not before. reCAPTCHA's keys come
  before the cutover because the captcha stops working the moment the site moves to a
  CI-built image, and fixing it afterwards would leave production unprotected in between.
- **Effort, as estimated in the session** (not measured): spike two days; image and compose
  two to three; canonical URL one to two; first run two; scheduling two; Stripe two; robots
  one; identity settings two; sitemap and llms one; brand three to five; second Installation
  one; reCAPTCHA keys one; cutover half a day plus a week of observation. Roughly three weeks
  to a customer-ready second Installation and the cutover.
- **The riskiest ticket is the brand**, not the image: it is the only one that removes
  behaviour from a live site. The image block is additive by construction.
- **Spike results.** Cold render latency was measured on production-like data on a developer
  machine, not the target host. A page-scoped revalidation of `/` leaves `robots`, `sitemap`
  and `llms` stale; the layout-scoped one refreshes all four, so no separate request-time
  ticket is needed and the Bootstrap must use the layout scope. Evidence:
  `docs/installations/spike-disposable-build-database.md`.
