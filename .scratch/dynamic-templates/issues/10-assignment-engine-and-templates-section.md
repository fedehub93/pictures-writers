# 10: Assignment engine and Templates admin section

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the editor can manage Page templates and the system decides which one wins. The server helper `resolveTemplate(pageType, ref)` implements [ADR-0057](../../../../docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md)'s most-specific-first chain — entity → category → type default → fall-through — skipping a template with no live version (never an error page), breaking multi-category ties by the post's editorial category order and then the category slug, at most three indexed lookups per request. Publishing, unpublishing or reassigning a template revalidates its page type's route patterns (the new `template` scope). The minimal v1 admin surface: a **Page templates** section under Content (`/admin/page-templates`) listing templates per page type, create/edit as a basic Puck document (no dynamic values yet — they land with later tickets), publish/unpublish, and assignment as type default plus per-category override. The surface is gated by the new `page_templates` permission area (`read`, `create`, `update`, `delete`, `publish`), seeded to `ADMIN` and `EDITOR`; the tRPC router `pageTemplates` maps to it through `AREA_ALIASES`, and publish/unpublish/assignment mutations require `page_templates.publish` explicitly.

**Blocked by:** 09 (Schema, registry skeleton and page types).

**Status:** ready-for-agent

- [ ] `resolveTemplate` integration tests cover the specificity chain, the multi-category tie-break, the no-live-version fall-through, and the partial-unique constraints
- [ ] An assignment survives every republish (rules reference roots, resolution reads the live version)
- [ ] From the admin the editor can create a template, publish it, assign it as default and as a per-category override, and unpublish it
- [ ] The `template` revalidation scope is tested (route patterns revalidate on publish/unpublish/reassign)
- [ ] Permission migration registers `page_templates.read/create/update/delete/publish` in the catalog and grants them to `ADMIN` and `EDITOR` (test on the `site-regions-permissions.test.ts` model)
- [ ] `pageTemplates` maps to the `page_templates` area in `authorization.test.ts`, and assignment mutations require `PAGE_TEMPLATES_PUBLISH`
- [ ] Layout/route gating, the sidebar "Page templates" entry and UI controls (Save, Publish, Delete, assign) follow the permission matrix in the spec
- [ ] Procedures and routes reject a user without the required permission with FORBIDDEN (tests)
- [ ] Lint, typecheck and the test suite are green
