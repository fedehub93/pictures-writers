# 01: Spike — build against a disposable database

**What to build:** Prove, with numbers, that a release image can be built in CI against a
disposable, empty PostgreSQL and still serve every Installation correctly at runtime. The
ticket produces a committed report and the ADR-0036 revision. It changes no production code.

**Blocked by:** None (can start immediately).

**Status:** done

**Production:** None. The spike runs locally and in a throwaway branch; nothing is deployed.

- [x] An empty, migrated PostgreSQL lets the build complete, and the build never reaches an Installation's database.
- [x] With no slugs prerendered, a content route renders on the first request and is served from cache afterwards.
- [x] `robots`, `sitemap` and `llms` are verified as request-time files (they are build-time today; the report answers per file); for each, the report states whether revalidating the neutral home at first run is enough or the file must stay request-time unconditionally.
- [x] Cold-render latency is measured on production-like data and recorded, naming the route and the number.
- [x] The report is committed, and ADR-0036's completion criterion is revised from "no database" to "a disposable database, never a site's", with the reason.

## Comments

**2026-12-03 — `cccaf465`**

Committed `docs/installations/spike-disposable-build-database.md`, revised
`docs/adr/0036-one-image-runtime-configuration.md` and its index row, and recorded the
answer in `.scratch/installation-image/spec.md` so the robots/sitemap/llms tickets do not
implement request-time unconditionally.

What the spike found:

- A cold build against an empty, migrated PostgreSQL completed in 96.1 s (Prisma generate
  1.8 s, migrate deploy 3.8 s, `next build` ~90.5 s) on a local Windows x64 machine. The
  build wrote only the neutral bootstrap rows (1 `Settings`, 1 `Seo`, 6 `SocialChannel`)
  and no content or users, which is why the database must be disposable. "Never reaches
  an Installation's database" rests on the build receiving one DSN and the artifact
  containing none of the probe rows from the agent database; the CI job still has to
  assert the stronger property (the build succeeds while the Installation's database is
  unreachable).
- With no slugs prerendered, every content route rendered on first request and was
  served from cache afterwards (`MISS` → `HIT`). On synthetic production-like data
  (1,200 posts, 150 Puck pages, 80 products): a 116 KB Puck page rendered cold in
  215–323 ms on the measured page (185 ms on a second) and hit in 3–5 ms; a 30 KB post in
  34–108 ms cold and ~3 ms hit; the first content request after a process start also pays
  a one-off 0.7–0.9 s warm-up.
- `robots.txt` and `sitemap.xml` are static at build, `llms.txt`/`llms-full.txt` have a
  1-hour ISR window; all four carry the neutral defaults baked from the empty database.
  A page-scoped revalidation of `/` leaves them stale; a **layout-scoped** one
  (`revalidatePath("/", "layout")`, which `revalidateContent("all")` already issues)
  refreshes all four. So revalidating the neutral home is enough for each file, provided
  the scope is layout; none has to become request-time unconditionally. The report
  tabulates the per-file result.
- Incidental, relevant to the Bootstrap ticket: Better Auth sign-up currently fails on a
  fresh database because `Account.issuer` is required and the Prisma adapter omits it.
  `scripts/seed-agent.ts` works around it by writing the issuer itself.

Verification: `npm run check:doc-citations` — 100 docs, 0 broken citations. No production
code, migrations or tests changed, so lint and typecheck were not run. Timings are from
the local machine, not the target ARM host; the target-host number stays unmeasured until
the image runs there.
