# Wayfinder map: dynamic templates and dynamic tags in the editor

Label: `wayfinder:map`

## Destination

A **complete spec** in `.scratch/dynamic-templates/spec.md` (+ the ADRs of the hard-to-reverse decisions): page templates for dynamic types (detail and archives), assignment via a scalable rule engine, typed dynamic tags per field, sources = models (post, product, categories, authors, tags) + global settings — all of it manageable by the user from the Puck editor. Ready to be split into implementation tickets.

## Notes

- **Planning only**: this effort produces decisions and the spec, not production code. Prototypes (the "Prototype: the dynamic tags picker" ticket) are throwaway artifacts on a branch, never merged.
- **Skills to consult**: `grilling` + `domain-modeling` for the decision tickets; `prototype` for the picker; `research` for the two research tickets.
- **Convention**: refer to tickets **by name**, never by number.
- **Effort language**: English throughout (map, tickets, ADR, glossary), switched at the "Data model and assignment engine" resolution; the throwaway research branches keep their findings as linked assets.
- **Fixed preferences (charting, confirmed by the user)**:
  - v1 = 4 page types: post detail, product detail, post category archive, product category archive.
  - An assigned template **wins** over today's hard-coded views; with no template, fall back to the existing views.
  - The **rule engine** is designed now, with a minimal v1 UI (default + per-category override).
  - **Typed fields**: an image field accepts only image sources, a text field only text sources, etc.
  - The TipTap body of a post/product is rendered by a **dedicated block** ("Post body"), freely positionable.
  - **Settings sources** (siteName, contactEmail, logoUrl, social, organization*) available **everywhere**, including normal Puck pages; entity sources only in the templates of their type.
  - **Everything from the editor**: a new admin "Templates" section; canvas preview with a real sample entity chosen by the user.
  - **Scalability** = adding a new model via code is mechanical (register the page type + its sources); no user-defined post types at runtime.
- **Key code facts** (from exploration, 2026-12-28):
  - Posts and products are **not Puck**: hard-coded views (`PostSlugView`, `BlogView`, `ShopLanding`, `CategoryView`, `ProductDetailView`); TipTap body (JsonB).
  - The **Root+Version** pattern everywhere; Puck documents live in `PageVersion.puckData` (JsonB).
  - **SmartLink** = the perfect precedent of a typed reference saved in puckData and resolved at render (`resolveSmartLinksInPuckData` in `src/modules/pages/server/queries/hydrate-published-page.ts`).
  - The text blocks' **Content fields are inline Tiptap rich text** (`RichtextField`; stored HTML normalised by `renderPublicRichText` in `src/puck/fields/rich-text/`), so a text prop is a string with HTML, not a plain string — dynamic tokens live in it as plain text, chipped by a view-only decoration (ADR-0058).
  - A `{{ }}` engine already exists in automations: `src/modules/automations/lib/interpolate.ts` (email/automations only).
  - `@puckeditor/core` 0.24 is Puck **upstream rescoped** to the `puckeditor` org, not a private fork (reference clone in `.reference/puck`). **There is no `templates` option in Puck 0.24**: page templates are purely an app concept. Typed dynamic tags need **zero core changes** (details in the "What the Puck fork offers for dynamic tags" ticket).
  - The catch-all `src/app/(home)/(routes)/[...slug]/page.tsx` does page-then-post fallback; posts and pages share the URL namespace.
  - Settings are read via `getSettings` (`src/data/settings.ts`); today only `Brand`/`Copyright`/`NavbarBlock` consume them.
  - A "dynamic" category is already in the Puck palette (`LatestPosts`/`Reviews`) with the block `index/render/server` pattern and metadata-based preview (`src/puck/collection-preview.ts`).
- **Attachments**: this session's model reads images; the Elementor screenshot was received and described in the "Elementor attachments from the user" ticket. The user has similar screenshots (image field, site settings) available on request.

## Decisions so far

- [Elementor attachments from the user](issues/03-elementor-attachments-from-the-user.md): screenshot received and described — a contextual in-field picker, sources grouped by context (Post/Archive/Site), free text and tags coexisting in the same field.
- [What the Puck fork offers for dynamic tags](issues/02-what-the-puck-fork-offers-for-dynamic-tags.md): Puck 0.24 = upstream rescoped (not a fork); typed dynamic tags are buildable with **zero core changes** (custom fields + `overrides.fieldTypes` + the metadata-snapshot pattern); no `templates` option in 0.24, page templates are an app concept. Findings on branch `research/puck-fork`.
- [How competitors model dynamic templates](issues/01-how-competitors-model-dynamic-templates.md): WordPress = a deterministic most-specific-first chain; Shopify = explicit assignment + typed tokens in free text (the model to adopt for composition, against Elementor's whole-value substitution); Elementor = condition sets whose conflict resolution is undocumented (the cautionary tale). Verdict: an ordered chain per-entity→category→default→hard-coded, escaping determined by the token type, route-level invalidation. Findings on branch `research/competitors`.
- [Data model and assignment engine](issues/05-data-model-and-assignment-engine.md): a dedicated `TemplateRoot`/`TemplateVersion` pair (the Site-region precedent, no URL) + a scoped `TemplateAssignment` table (default/category/entity, one nullable FK per target table, partial uniques in SQL, no sort column) + Prisma-enum page types with a typed code registry + a per-route `resolveTemplate` helper before each hard-coded view; resolution entity→category→default→hard-coded with the editorial tie-break for multi-category posts; category scope enabled for the post detail too. ADR-0057 + `GLOSSARY.md` "Page templates"; the effort switched to English.
- [Composing free text and dynamic values](issues/04-composing-free-text-and-dynamic-values.md): one mechanism for every field kind — free text + `{{ sourceKey }}` tokens in text fields, stored as a **raw string** with a **closed registry grammar** and fail-safe literal rendering; whole-value fields (image, link target) hold exactly one dynamic source as a Smart-link-style union; in Tiptap content the token is plain text rendered as a chip by a view-only decoration (no schema node); a link's label composes, its target stays whole-value; the resolver is new (automations semantics, not code); the canvas resolves against the sample entity. ADR-0058; `GLOSSARY.md` gains "Token".
- [Resolution pipeline, cache and security](issues/06-resolution-pipeline-cache-and-security.md): a single server resolution pass over `puckData` (the Smart-link walk precedent) consuming a sources map — entity + settings in templates, settings-only on normal pages — with "Post body" as the only server block; the canvas previews through the same pure resolver via a metadata snapshot of a **non-persisted sample entity**; invalidation is by type via the registry's route patterns (new `template` scope, plus category/tag/author scopes closing a pre-existing gap), no template→entity map; security = per-source escaper in the registry, validated URLs, empty-text fallback, block empty states, hostile-input tests in the spec; SEO stays out of the canvas (entity SEO via `generateMetadata`, unchanged by assignment). ADR-0059; `GLOSSARY.md` gains "Sample entity".
- [Prototype: the dynamic tags picker](issues/07-prototype-the-dynamic-tags-picker.md): the picker is **A's popover** — a small dynamic button inside every compatible field opening the compatible sources only, grouped by context (Post/Site), each previewing its sample value; whole-value fields display the chosen source as a chip/badge; the canvas button joins the inline toolbar. **C's `{{` typeahead is kept as a second trigger opening the same popover** at the caret (not the flat list; the `Ctrl+K` palette is dropped). B's dual-mode fields are discarded. **Save-time validation warns** on hand-typed tokens outside the registry (render keeps the fail-safe literal). Prototype on branch `prototype/dynamic-tags-picker` (`c224742e`), never merged.
- [Assemble the final spec](issues/08-assemble-the-final-spec.md): the spec is written at `.scratch/dynamic-templates/spec.md` and **approved by the user** (final review, 2026-12-29) — the destination is reached. It assembles every decision above with ADR-0057/0058/0059, derives the **source inventory** from the models (the last fog: 8 post, 10 product, 3 archive, 9 settings sources, each with its compatibility category), fixes the testing posture (one new seam: the pure resolver shared by the public pass and the canvas), and records the roadmap (tag archive, blog index, shop listing, per-entity override UI) and out of scope. At the user's instruction the 7 implementation tickets were born via `to-tickets` as `ready-for-agent` issues 09–15.

## Not yet specified

None — the last patch (the exhaustive source-per-field list) graduated into the spec's source inventory, and the map's destination is reached.

## Out of scope

- **Conditional header/footer per template**: a redesign of the SiteRegions, separate effort.
- **Retiring the legacy Widget model** (`POST_SIDEBAR`/`POST_BOTTOM`/`MODAL_POPUP`): overlapping with the new system but separate; dedicated effort.
- **User-defined post types at runtime**.
- **The implementation itself**: the destination is the spec; build tickets are born after, outside wayfinder — now born, at the user's instruction, as `ready-for-agent` issues 09–15.
- **The per-entity override UI** (assigning a template to one specific post/product): the engine already covers entity scope (ADR-0057) and v1 ships the minimal UI fixed at charting (default + per-category); the UI is post-v1, recorded by the spec as roadmap ("Assemble the final spec" already lists it there).
