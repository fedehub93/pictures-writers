# 01: Spike — build against a disposable database

**What to build:** Prove, with numbers, that a release image can be built in CI against a
disposable, empty PostgreSQL and still serve every Installation correctly at runtime. The
ticket produces a committed report and the ADR-0036 revision. It changes no production code.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Production:** None. The spike runs locally and in a throwaway branch; nothing is deployed.

- [ ] An empty, migrated PostgreSQL lets the build complete, and the build never reaches an Installation's database.
- [ ] With no slugs prerendered, a content route renders on the first request and is served from cache afterwards.
- [ ] `robots`, `sitemap` and `llms` are verified as request-time files; for each, the report states whether revalidating the neutral home at first run is enough or the file must stay request-time unconditionally.
- [ ] Cold-render latency is measured on production-like data and recorded, naming the route and the number.
- [ ] The report is committed, and ADR-0036's completion criterion is revised from "no database" to "a disposable database, never a site's", with the reason.
