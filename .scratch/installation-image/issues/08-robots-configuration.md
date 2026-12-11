# 08: robots.txt is configured, not hand-written

**What to build:** An admin edits the crawl rules from a validated form: disallow rules, the AI
crawler policy, the sitemap switch and an optional extra block. The extra block is parsed on
save and rejected if it contains anything outside the robots grammar. The served file is
generated at request time from Installation settings.

**Blocked by:** 01 (Spike — build against a disposable database).

**Status:** done

**Production:** Additive. The form seeds the rules that are hardcoded today, so the served file
is unchanged on the first save.

- [x] The form seeds today's rules, and saving them unchanged produces the same file.
- [x] An invalid extra block is rejected naming the offending line; a valid one is appended.
- [x] The AI crawler policy defaults to the crawlers allowed today and is editable.
- [x] The file is generated per request and reflects a settings change without a deploy.

## Comments

**2026-12-11 - `eec5680a`, `3219b8d2`**

The crawl rules are now a setting. `Settings.robots` (JSON, `null` = defaults) ships with its
migration; `src/shared/lib/robots.ts` owns the defaults, the lenient reader used by the route,
the strict input validator used by the API and form, and the renderer. The defaults are pinned to
the arrays the deleted `src/app/robots.ts` served, so an Installation that never saves the form
serves the same file.

- The settings page at `/admin/settings/robots` seeds the form from the defaults (or the saved
  configuration) and posts the normalized object to `PATCH /api/settings`. The API rejects the
  write, naming the offending line, when the extra block is outside the robots grammar; the form
  runs the same validator before sending.
- The extra block requires each rule to follow a `User-agent` line: the block is appended after
  the generated groups rather than merged into them, so a leading `Disallow` would silently join
  the previous group. Line numbers are reported against the textarea, leading blank lines
  included. A disallow rule carrying a line break is refused, so the rendered file cannot be
  malformed.
- The file is a Route Handler (`src/app/robots.txt/route.ts`) with `force-dynamic`, not the
  `robots.ts` metadata route: the serializer only emits a structured rule object and cannot carry
  the raw extra block. `next build` prerendered the handler as static without the export, so the
  ticket's per-request requirement needs it. ADR-0036 records the exception; the sitemap and both
  `llms` files keep the static-ISR behaviour from the spike.
- Documentation updated: the release-image, compose-contract, self-hosting and AI-SEO guides, the
  spike addendum, and the bootstrap test comment that still claimed a revalidation refreshed
  robots.

Verification:

- `npm run lint` - 0 errors, 244 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run test:run` - 321 files, 2,906 tests passed.
- `npm run build:agent` - pass; the route table lists `ƒ /robots.txt` (dynamic) after the
  `force-dynamic` export.
- `npm run check:doc-citations` - 105 docs, 0 broken citations.
- New coverage: the defaults equal today's rules and validate unchanged; the renderer reproduces
  the previous file shape, blocks AI crawlers when asked, omits the sitemap and appends a valid
  extra block; the validator names the offending line (including a leading-blank-lines case),
  rejects a rule with no group and a path carrying a line break; the route serves defaults, a
  saved configuration, and a change made between two requests; the settings API saves a
  normalized configuration and rejects an invalid extra block without writing.
