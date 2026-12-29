# 09: Schema, registry skeleton and page types

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the foundation every later ticket stands on, with no UI and no rendering yet: the Page template storage and the page-type registry. Storage follows [ADR-0057](../../../../docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md) — a dedicated `TemplateRoot`/`TemplateVersion` pair on the Site-region precedent (full Root + Version contract: draft/live/scheduled, history, unpublish; no slug, no URL; the version lean: `puckData`, status, version, author, no SEO row, no cover) — plus the `TemplateAssignment` table (page type, template, scope `TYPE_DEFAULT` | `CATEGORY` | `ENTITY`, exactly one of the four nullable target FKs, cascades everywhere). The `TemplatePageType` Prisma enum carries the four v1 page types (post detail, product detail, post category archive, product category archive). The typed code registry in the templates module declares, per page type: the entity model, the context (detail/archive), the route patterns to revalidate, and the admitted scopes — the dynamic-source entries themselves come with the "Source inventory and canvas sample entity" ticket.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Migration deploys on the test database; the partial unique indexes (one default per page type, one rule per (type, category), one per (type, entity)) are written by hand in the migration SQL and enforced
- [ ] Deleting a template, a category or an entity removes its rules (cascade — no orphan rules possible)
- [ ] The registry contract test passes: every page type declares entity model, context, route patterns and admitted scopes
- [ ] The hand-written SQL is checked against a seeded scratch database per the migration-check doc
- [ ] The Prisma client is regenerated; lint, typecheck and the test suite are green
