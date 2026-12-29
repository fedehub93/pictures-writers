# 12: Hydrate pass, dispatcher and Post body block

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the first end-to-end visible behaviour: a published template assigned to a page type renders on the real route instead of the hard-coded view, and with no matching template the hard-coded view renders exactly as today. The dispatcher calls `resolveTemplate` just before each hard-coded view (the page-then-post catch-all for the post detail; the shop category and product routes for product pages — the `download` and `submission` sub-routes untouched). Resolution is the single server-side hydrate pass of [ADR-0059](../../../../docs/adr/0059-dynamic-values-resolve-in-a-hydrate-pass-with-registry-scoped-invalidation.md) — a value-based recursive walk on the Smart-link precedent, the fourth hydration pass — consuming a sources map: entity + settings sources for a template, **settings-only for a normal page**, so settings tokens light up on every Puck page. The **Post body** server block (the `LatestPostsServer` pattern, freely positionable) renders the entity's TipTap body — the post's article, the product's description — and is the only block that knows anything about resolution. SEO is untouched: each route's `generateMetadata` keeps producing title/description/canonical from the entity's SEO row, identical in both branches. The shared resolver piece moves to shared code when the pages module imports it, per the repo convention.

**Blocked by:** 10 (Assignment engine and Templates admin section), 11 (Token grammar and pure resolver).

**Status:** done

- [x] Route-level tests: no template → the hard-coded view, unchanged; assigned template → templated rendering on the same route; no-live-version → fall-through
- [x] The Post body block renders the post's body and the product's description, positioned freely in the template
- [x] A settings token resolves on a normal (non-template) Puck page
- [x] SEO regression: `generateMetadata` output is identical between the templated and hard-coded branches
- [x] Lint, typecheck and the test suite are green; the production build against the agent database passes

## Comments

**2026-12-29 — landed in `e1b747f4`** (`feat(templates): dispatch page templates and render the Post body`, branch `feat/dynamic-templates-12-hydrate-pass-dispatcher`; merged the local ticket-10 branch and `master` as dependencies first because ticket 10 was not yet merged).

What landed, per the ticket's scope:

- **Dispatcher**: the page-then-post catch-all (`POST_DETAIL`), the blog category route (`POST_CATEGORY_ARCHIVE`, numeric pages and tag archives untouched), and the shop category (`PRODUCT_CATEGORY_ARCHIVE`) and product (`PRODUCT_DETAIL`) routes resolve the template just before their hard-coded views; the `download` and `submission` sub-routes are untouched. No match or a template with no live version falls through to the existing view.
- **Hydrate pass**: `renderTemplatePage` runs the template's document through form hydration, Smart-link resolution and the dynamic-value walk with the entity + settings sources map; normal published Pages, the Home and draft previews run the settings-only walk through the shared `resolveDynamicValuesWithSettings` helper. The pure resolver and `dynamic-sources` moved to `src/shared/lib/` now that the pages module imports them; `PuckRender` accepts `metadata`.
- **Settings and entity sources**: `buildSettingsDynamicSources` covers the Installation fields and configured social channels; `template-sources.ts` builds the post detail, product detail, post category and product category sources (the `product.metadata.*` entries and the rest of ticket 13's canvas/sample work remain deferred to ticket 13).
- **Post body**: the `PostBody` block (styles + animation, `inline: true`, root receives `dragRef`) renders the entity's TipTap document from template metadata, with the server entry injecting the full `TipTapRendererV2` (the DB-backed product card) while the client canvas uses the extracted client-safe content renderer. The block is in the template palette under Dynamic and the public page render config.
- **Tests**: route-level suites cover hard-coded fallback, no-live-version byte-identical fallback, templated rendering for all four page types with Post body order and entity tokens, settings tokens on a normal Page, and SEO metadata identity before/after assignment for post detail, product detail, product category archive and blog category archive.

**Verification output.** Full suite `npm run test:run` → 379 files, 3659 tests, 0 failures; `npm run lint` (quiet) exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` → 113 docs, 0 broken citations; `npm run build:agent` → compiled successfully with migrations up to date. The pre-existing untracked `.scratch/security/` directory was left untouched.
