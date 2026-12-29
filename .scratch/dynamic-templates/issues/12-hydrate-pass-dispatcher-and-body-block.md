# 12: Hydrate pass, dispatcher and Post body block

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the first end-to-end visible behaviour: a published template assigned to a page type renders on the real route instead of the hard-coded view, and with no matching template the hard-coded view renders exactly as today. The dispatcher calls `resolveTemplate` just before each hard-coded view (the page-then-post catch-all for the post detail; the shop category and product routes for product pages — the `download` and `submission` sub-routes untouched). Resolution is the single server-side hydrate pass of [ADR-0059](../../../../docs/adr/0059-dynamic-values-resolve-in-a-hydrate-pass-with-registry-scoped-invalidation.md) — a value-based recursive walk on the Smart-link precedent, the fourth hydration pass — consuming a sources map: entity + settings sources for a template, **settings-only for a normal page**, so settings tokens light up on every Puck page. The **Post body** server block (the `LatestPostsServer` pattern, freely positionable) renders the entity's TipTap body — the post's article, the product's description — and is the only block that knows anything about resolution. SEO is untouched: each route's `generateMetadata` keeps producing title/description/canonical from the entity's SEO row, identical in both branches. The shared resolver piece moves to shared code when the pages module imports it, per the repo convention.

**Blocked by:** 10 (Assignment engine and Templates admin section), 11 (Token grammar and pure resolver).

**Status:** ready-for-agent

- [ ] Route-level tests: no template → the hard-coded view, unchanged; assigned template → templated rendering on the same route; no-live-version → fall-through
- [ ] The Post body block renders the post's body and the product's description, positioned freely in the template
- [ ] A settings token resolves on a normal (non-template) Puck page
- [ ] SEO regression: `generateMetadata` output is identical between the templated and hard-coded branches
- [ ] Lint, typecheck and the test suite are green; the production build against the agent database passes
