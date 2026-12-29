# 10: Assignment engine and Templates admin section

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the editor can manage Page templates and the system decides which one wins. The server helper `resolveTemplate(pageType, ref)` implements [ADR-0057](../../../../docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md)'s most-specific-first chain — entity → category → type default → fall-through — skipping a template with no live version (never an error page), breaking multi-category ties by the post's editorial category order and then the category slug, at most three indexed lookups per request. Publishing, unpublishing or reassigning a template revalidates its page type's route patterns (the new `template` scope). The minimal v1 admin surface: a **Page templates** section under Content (`/admin/page-templates`) listing templates per page type, create/edit as a basic Puck document (no dynamic values yet — they land with later tickets), publish/unpublish, and assignment as type default plus per-category override. The surface is gated by the new `page_templates` permission area (`read`, `create`, `update`, `delete`, `publish`), seeded to `ADMIN` and `EDITOR`; the tRPC router `pageTemplates` maps to it through `AREA_ALIASES`, and publish/unpublish/assignment mutations require `page_templates.publish` explicitly.

**Blocked by:** 09 (Schema, registry skeleton and page types).

**Status:** done

- [x] `resolveTemplate` integration tests cover the specificity chain, the multi-category tie-break, the no-live-version fall-through, and the partial-unique constraints
- [x] An assignment survives every republish (rules reference roots, resolution reads the live version)
- [x] From the admin the editor can create a template, publish it, assign it as default and as a per-category override, and unpublish it
- [x] The `template` revalidation scope is tested (route patterns revalidate on publish/unpublish/reassign)
- [x] Permission migration registers `page_templates.read/create/update/delete/publish` in the catalog and grants them to `ADMIN` and `EDITOR` (test on the `site-regions-permissions.test.ts` model)
- [x] `pageTemplates` maps to the `page_templates` area in `authorization.test.ts`, and assignment mutations require `PAGE_TEMPLATES_PUBLISH`
- [x] Layout/route gating, the sidebar "Page templates" entry and UI controls (Save, Publish, Delete, assign) follow the permission matrix in the spec
- [x] Procedures and routes reject a user without the required permission with FORBIDDEN (tests)
- [x] Lint, typecheck and the test suite are green

## Comments

**2026-12-29 — landed in `665942b6`** (`feat(templates): resolve page template assignments and ship the admin section`, branch `feat/dynamic-templates-10-assignment-engine`).

What landed:

- **Assignment engine** (`src/modules/templates/server/resolve-template.ts`): `resolveTemplate(pageType, ref)` fetches the whole candidate set in one round trip — an `OR` over the three specificity levels, each branch probing the level's own partial unique index — plus at most one read of the entity's categories for a detail type (post categories ordered by `PostCategory.sort` then slug, read from the live version with a current-draft fallback). Rules whose template has no live version are skipped and the chain falls through; the winner is picked by level, then by the entity's category order. `null` is the fall-through to the hard-coded view.
- **`template` revalidation scope** (`src/shared/lib/revalidate-content.ts` + `server/revalidate-template.ts`): the scope's `slug` argument is a route pattern from the page-type registry, revalidated as a page file. Publish, unpublish, assignment writes and delete walk the type's patterns; drafts never revalidate; no-op publish/unpublish revalidates anyway (the Site region precedent — an idempotent revalidate is harmless, a missed one serves a stale page). Delete also revalidates: a small, deliberate extension of the spec's publish/unpublish/reassign list, because deleting an assigned template changes rendering through the same cascade.
- **Permissions**: migration `20261229140000_add_page_templates_permissions` (the `site_layout` idiom: five catalog rows + ADMIN/EDITOR grants, `ON CONFLICT DO NOTHING`); `PAGE_TEMPLATES_*` constants and `AREA_ALIASES: pageTemplates → page_templates` in `permissions.ts`; `assignDefault`/`assignCategory` gated on `PAGE_TEMPLATES_PUBLISH` via `permissionProcedure`, everything else path-derived.
- **Admin surface**: `/admin/page-templates` (list per page type in tabs: default + per-category assignment selects, templates table, create dialog, delete confirm) and `/admin/page-templates/[rootId]` (Puck builder on the Site region editor shell, restricted palette in `src/puck/template/editor-config.tsx` — the page palette minus the dynamic collection blocks, plain `RootEditor` root), plus the "Page templates" sidebar entry under Content.

Judgement calls, with reasons:

- **No read procedures in the router.** The list and the editor page read through server components and refresh with `router.refresh()`, so there is nothing for a `get*` procedure to serve. The spec's "`get*` require read" letter is moot; the read surface is the route gate (`page_templates.read` for the list, `page_templates.update` for the builder), both tested.
- **The FORBIDDEN tests run the real `@/trpc/init` middleware**, mocking only the session lookup and Next request primitives, with the router mounted under its production key — a bare `createCallerFactory(router)` caller yields paths without the `pageTemplates.` prefix, which would silently miss the `AREA_ALIASES` mapping the test exists to prove. Route gating is asserted on `requirePermission` for both routes (redirect, not FORBIDDEN — that is what a route does).
- **UI-control gating tests follow the Site regions precedent**: the tRPC-free Edit action is unit-tested for the hide/show matrix; the other controls are hook-ordered before their permission early-returns, so their gating is covered at the seams that matter (FORBIDDEN procedures, route gates) rather than by heavy provider scaffolding no precedent carries.
- **`listPageTemplateSections`** is the list's single read (templates + rules + both taxonomies), shaped per registry page type so a new type appears with no extra wiring; its grouping and override mapping are DB-tested.

**Migration check, per `docs/agents/migration-check.md`**: scratch database `pictures_writers_migration_check` on the test container — pre-migration schema deployed with the new migration set aside (roles present, zero `page_templates` permissions), the migration applied on top, asserted: catalog exactly `create,delete,publish,read,update`; ADMIN 5/5, EDITOR 5/5, USER 0/5; the raw SQL replayed a second time inserted zero rows (idempotent). Scratch database dropped afterwards. `build:agent` applied the migration to the agent database (catalog 5, EDITOR 5).

**Code review (two-axis, standards + spec)** found one hard violation — five client components missing the `client-only` import the conventions require — and a duplicated `formatDate` across the templates panel and the Site regions view, now a shared `formatDateTime` in `src/shared/lib/format.ts` (the second-module trigger the conventions name). Closed in the same commit: malformed line and duplicate imports, a shared leading-slash helper in `revalidate-content.ts`, publish/unpublish returning the page type from the transaction instead of re-reading the root, and two pure label-indexer helpers inlined. Judgement calls kept: the error mapper's unused `staleMessage` option (byte-for-byte parity with the Site regions mapper it clones) and `create` without an error mapper (the precedent's shape). The spec axis found no missing requirement; its coverage suggestions (list-query test, builder route gate test) were added before the amend.

**Verification output.** Full suite `npm run test:run` → 376 files, 3618 tests, 0 failures (templates module: 110 tests across 8 files; partial uniques remain covered by 09's `template-assignment.test.ts`, 18 tests); `npm run lint` (quiet) exit 0; `npm run typecheck` exit 0; `npm run build:agent` → compiled successfully with both routes in the trace; `npm run check:doc-citations` → 0 broken citations. No browser probe ran: the builder canvas is untouched (the template palette reuses the existing shell), so the Puck suites and the agent build cover this change's surface.
