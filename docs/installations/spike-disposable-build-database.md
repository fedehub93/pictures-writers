# Spike: build a release against a disposable database

**Ticket:** `.scratch/installation-image/issues/01-spike-disposable-build-db.md`
**Spec:** `.scratch/installation-image/spec.md`
**Date:** 2026-12-03
**Verdict:** the build works against an empty, migrated PostgreSQL, and a content route
renders on first request and is served from cache afterwards. `robots.txt`, `sitemap.xml`,
`llms.txt` and `llms-full.txt` are baked at build time and are refreshed by a
**layout-scoped** revalidation of `/`; a page-scoped one leaves them stale. None of the
four has to stay request-time unconditionally.

## Question

Can one release image be built in CI against a disposable, empty PostgreSQL — never an
Installation's database — and still serve every Installation correctly at runtime? The
measured unknowns were the cost of the first render after a release and which of the
generated discovery files a Bootstrap revalidation can repair.

## Method

- Disposable database: a fresh `pictures_writers_spike` / `pictures_writers_spike2`
  database on the test PostgreSQL container (16.15, `127.0.0.1:5433`), created empty.
  `prisma migrate deploy` applied all 100 migrations (3.8 s); no rows were seeded before
  the build.
- Build: the real `next build` (`next@16.5.0`, Turbopack, Node 24.18.0) with
  `DATABASE_URL` overridden to the disposable database and `BETTER_AUTH_SECRET` taken from the
  agent environment (`npm run agent:env`). The `NEXT_PUBLIC_APP_URL`/`BETTER_AUTH_URL` origin was
  `http://127.0.0.1:3400`.
- Runtime: `next start` on port 3400 against the same database, first with the database
  the build saw, then with content inserted *after* the build so every content route was
  necessarily unbuilt.
- Production-like data (synthetic, because production volume is not something this
  session may read): 1,200 published posts (60 TipTap paragraphs each, ~12 KB of JSON),
  150 published Puck pages (30 blocks each, ~116 KB of rendered HTML), 40 categories,
  120 tags, 80 products in 8 product categories. Inserted with raw Prisma `createMany`
  plus one pointer update per root in 2.2 s.
- Timings are `curl` `time_total` against `next start` on a Windows x64 machine
  (i5-13500, 31.7 GB RAM). They are not the target ARM host's numbers; they set the
  order of magnitude and the ratio between a render and a cache hit.

## Results

### 1. The build completes against an empty, migrated database

A truly cold build (`.next` removed first) finished in **96.1 s**: Prisma generate 1.8 s,
`prisma migrate deploy` 3.8 s, `next build` ~90.5 s (compile 38.6 s, TypeScript 52 s,
static generation 1.85 s for the 80 static pages `next build` reports, on 19 workers). A warm rebuild finished in
**26.1 s**.

The build log names only the disposable database:

```
Datasource "db": PostgreSQL database "pictures_writers_spike2", schema "public" at "127.0.0.1:5433"
```

The build is not read-only. After the build the disposable database held exactly the
neutral bootstrap rows and no content:

| Table | Rows |
| --- | --- |
| `Settings` | 1 (`siteName = "Pictures Writers"`, `siteUrl = NULL`) |
| `Seo` | 1 |
| `SocialChannel` | 6 |
| `PostRoot`, `PageRoot`, `ProductRoot` | 0 |
| `User` | 0 |

`getSettings` (`src/data/settings.ts`) creates that row on first read, and the build
prerenders pages that call it. This is why the build database must be disposable and
migrated, not shared: a build writes to it.

That the build never reached an Installation's database rests on two checks. First, the
build is given exactly one DSN: the driver overrides `DATABASE_URL` in the child
environment, and Next does not overwrite an environment variable already present with the
value from `.env`. Second, the artifact contains none of the probe rows that stand in for
an Installation (`pictures_writers_agent`): a grep over `.next/server/app/**/*.body` for
`Probe page`, `Probe heading`, `Probe post` and `SITE-REGION-HEADER-9f2c` found nothing,
and the discovery files carry the neutral defaults above. The CI job still needs to assert
the stronger property — the build succeeds while the Installation's database is unreachable —
because setting a different `DATABASE_URL` alone only proves where the build looked.

### 2. No content slugs are prerendered

`generateStaticParams` on `[...slug]` returns `blog` plus whatever published posts and
pages the database holds. Against the empty database the route table showed only `/blog`
under `[...slug]`; no post, page or product slug was generated, and
`.next/prerender-manifest.json` contained no such route. `dynamicParams = true` and
`revalidate = 86400` carry every other route on demand, unchanged.

The discovery files are all build-time today:

| Route | Build mode | Revalidate |
| --- | --- | --- |
| `/robots.txt` | static | none |
| `/sitemap.xml` | static | none |
| `/llms.txt` | static | 3600 s |
| `/llms-full.txt` | static | 3600 s |

The bodies baked from the empty database are already wrong for any real Installation:

| File | Baked size | Baked content |
| --- | --- | --- |
| `robots.txt` | 4,641 B | ends `Sitemap: null/sitemap.xml` |
| `sitemap.xml` | 110 B | empty `<urlset>` |
| `llms.txt` | 1,757 B | links such as `(null/about/)` |
| `llms-full.txt` | 343 B | header and boilerplate only, no content |

The neutral build is "not another Installation's", not "brandless": `llms.txt` still
carries the hardcoded product copy from `src/lib/llms.ts`, and the fallback header and
footer name "Pictures Writers". Moving that copy into settings is the brand ticket, not
this one.

### 3. A content route renders cold once, then comes from cache

Every content route was missing from the cache because the database was empty at build
time. The first request returned `x-nextjs-cache: MISS`, the second `HIT`, with identical
bytes. Measured on the synthetic data:

| Route | HTML | Cold render | Cache hit |
| --- | --- | --- | --- |
| `/spike-articolo-0001/` (post) | 30 KB | 108 ms | 2.9 ms |
| `/spike-articolo-0002/` (post) | 30 KB | 34–43 ms | 2.4–3.0 ms |
| `/spike-page-002/` (Puck page) | 116 KB | 215–323 ms | 3.1–4.7 ms |
| `/blog/3/` (paginated listing, 1,200 posts) | 66 KB | 81–93 ms | 2.7–3.0 ms |
| `/shop/categoria-shop-1/spike-prodotto-001/` (product) | 36 KB | 43–61 ms | 2.5–2.8 ms |

Two caveats belong in the record:

- The first content request after a **process start** pays an extra one-off cost of about
  **0.7–0.9 s** (module loading, JIT) that is not a property of the route: the same page
  took 880 ms as the first request on a fresh process and 3 ms on the second.
- ISR entries survive a `next start` restart in place (a previously rendered page was a
  `HIT` 14 ms after restart). They do **not** survive a new image, whose `.next` contains
  only the build's artifact; the first request after a release is therefore a render.
  That is the trade-off the spec accepts.

### 4. `robots`, `sitemap` and `llms` are repair-able by a layout-scoped revalidation

The neutral build was served, then the database was updated with a name, a canonical URL
and content (the state a Bootstrap produces), then one revalidation was invoked at a
time. The bodies were compared byte-for-byte after each step.

| Step | `robots.txt` | `sitemap.xml` | `llms.txt` | `llms-full.txt` |
| --- | --- | --- | --- | --- |
| after seeding, no revalidation | 4,641 B (stale) | 110 B (stale) | 1,757 B (stale) | 343 B (stale) |
| `revalidatePath("/", "page")` | unchanged | unchanged | unchanged | unchanged |
| `revalidatePath("/", "layout")` | 4,658 B | 245,385 B | 1,853 B | 154,163 B |
| `revalidateContent("all")` | same as layout | same as layout | same as layout | same as layout |

After the layout-scoped call, `robots.txt` ended `Sitemap:
http://127.0.0.1:3400/sitemap.xml`, the sitemap listed every seeded URL, and both `llms`
files carried the Installation's name and links. `revalidateContent("all")` is
`revalidatePath("/", "layout")` plus `revalidatePath("/sitemap.xml")`; the sitemap path is
redundant for these four.

Per file:

| File | Refreshed by a page-scoped home revalidation | Refreshed by a layout-scoped home revalidation | Must it be request-time? |
| --- | --- | --- | --- |
| `robots.txt` | no | yes | no |
| `sitemap.xml` | no | yes | no |
| `llms.txt` | no | yes, and self-heals within 1 h anyway | no |
| `llms-full.txt` | no | yes, and self-heals within 1 h anyway | no |

**Addendum (2026-12-11):** the robots ticket made `/robots.txt` a Route Handler
(`src/app/robots.txt/route.ts`), generated per request from the crawl settings. The metadata route
could not carry the admin's validated extra block verbatim. The sitemap and both `llms` files keep
the static ISR behaviour measured above; the layout-scoped revalidation still repairs those three.

**Addendum (2026-12-11, later):** the sitemap and llms ticket moved the remaining three files to
request time as well. `src/app/sitemap.ts` and both `llms` route handlers export `force-dynamic`
and are generated from settings and published content on every request. The measurements and the
per-file answer above describe the implementation before that ticket: revalidation is no longer
what keeps those three files correct, and `/sitemap.xml` is no longer the empty build-time
document.

**Answer to the ticket's question:** revalidating the neutral home at Bootstrap is
enough for each of the three, provided it is the layout scope. A page-only revalidation
leaves all four serving the build-time bodies. Keeping them request-time unconditionally
is not required by this evidence; it would only close the window between container start
and the Bootstrap, when a crawler can reach the neutral files.

Note also that the public pages self-heal without any revalidation: every route under
`(home)/layout.tsx` inherits a 60-second revalidate from the cached site regions
(`src/modules/site-regions/server/queries/get-live-region-by-key.ts`), so the neutral
`/` and `/blog/` were replaced on their own within about a minute in this run. The three
metadata files have no such window (`llms` has an hour), which is why they need the
explicit call.

## What this means for the tickets that follow

- **Image and compose:** build in CI against a disposable, migrated PostgreSQL service,
  and assert that the build succeeds while the Installation's database is unreachable
  rather than only setting a different `DATABASE_URL`.
- **Bootstrap:** after recording the canonical URL and creating the admin, call the
  layout-scoped revalidation (`revalidateContent("all")` is that call today), and add a
  test asserting that `robots.txt`, `sitemap.xml`, `llms.txt` and `llms-full.txt` change
  after it. A page-scoped call is not enough.
- **Robots and llms tickets:** when the crawl configuration or the generated `llms` copy
  becomes editable, the save must revalidate its own file; `revalidateContent("settings")`
  does not name any of the four.
- **Crawl files do not need `force-dynamic`.** Static ISR plus revalidation is cheaper and
  meets the isolation requirement after the Bootstrap.

## Incidental findings

- `scripts/seed-agent.ts` says a database with no published post cannot prerender `/blog`.
  That is no longer true: the empty database built `/blog` with the same body and byte
  size as a build with posts. The comment can be corrected the next time the agent seed
  is touched.
- Better Auth's sign-up currently fails on a fresh database. `Account.issuer` is a
  required column (`prisma/schema.prisma`), and the Prisma adapter inserts an account
  without it:

  ```
  PrismaClientValidationError: Invalid `prisma.account.create()` invocation
  Argument `issuer` is missing.
  ```

  The probe seed works around this by writing `issuer: "local:credential"` itself. The
  Bootstrap ticket, which creates the first admin through Better Auth's API, has to fix
  the adapter (or supply the issuer) before it can use sign-up.

## Reproduction

The disposable database, the override environment and the seed scripts were working
material and are not committed. To repeat the measurement:

1. Create an empty database on the test container and apply the migrations
   (`npx prisma migrate deploy` with `DATABASE_URL` pointing at it).
2. Remove `.next` and run `next build` with that `DATABASE_URL` and the auth values from
   `.env.agent`; record the durations from the build log.
3. Inspect `.next/server/app/robots.txt.body`, `sitemap.xml.body`, `llms.txt.body` and
   `llms-full.txt.body`; they carry the neutral defaults.
4. Start `next start` against the same database, insert content and a canonical URL,
   then request an unbuilt content route twice: `MISS` then `HIT`.
5. Request the four discovery files, invoke `revalidatePath("/", "page")` and request
   them again (unchanged), then invoke `revalidatePath("/", "layout")` and request them
   again (all four re-render with the seeded values).
