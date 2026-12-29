# How competitors model dynamic templates

Type: research
Status: resolved
Blocked by: —

## Question

How do WordPress, Elementor and Shopify (plus Webflow/Framer as a control) model **templates for dynamic pages** and **dynamic values**? Specifically:

1. **Templatable page types and the assignment hierarchy**: the WordPress template hierarchy (single → category → index), Elementor Theme Builder display conditions (inclusions/exclusions, default/single entity/entire site), Shopify JSON template assignment (by type, suffix, and alternate templates). How they resolve the conflict when multiple rules match.
2. **Dynamic value sources and per-field typing**: Elementor's Dynamic Tags (Post/Archive/Site/Site Settings groups; how an image field filters only image sources), Shopify's metafields/metaobjects and the Liquid filters per type.
3. **Free text + dynamic value in the same field**: how Elementor does it (value substitution vs token), documented or community-emerging pros and cons (escaping, preview, i18n, copy/paste of content with tags).
4. **Caching/invalidation** when the referenced entity changes: WordPress re-renders per request, Elementor and CSS/HTML regeneration, Shopify and theme regeneration — what applies to a self-hosted Next.js CMS with ISR + `revalidatePath` (single-instance, ADR-0001).
5. **Verdict**: what to adopt and what to avoid for a Next.js + Puck CMS with the Root+Version pattern and a fallback on hard-coded views.

Primary sources: official documentation (developer.wordpress.org, Elementor docs, shopify.dev). Find facts, not opinions; where a mechanism is poorly documented, say so explicitly.

Output: findings on the throwaway branch `research/competitors`, file `.scratch/dynamic-templates/research/competitors.md`. Branch never merged, no PR. The project context is in the [map](../map.md).

## Answer

Resolved 2026-12-28 via a research subagent. Full findings (437 lines, WordPress/Shopify/Elementor/Webflow+verdict sections): branch [`research/competitors`](https://github.com/fedehub93/pictures-writers/tree/research/competitors), file `.scratch/dynamic-templates/research/competitors.md`, commit `401296ef`. Synthesis:

1. **WordPress**: deterministic most-specific-first candidate chain (`single-{type}-{slug}` → … → `index`); the first matching file wins — conflicts are structurally impossible; block themes add DB-editable templates that override the immutable files, with a hybrid fallback.
2. **Shopify**: no matching engine — **a template explicitly assigned** per resource (an admin dropdown), falling back to the type default if absent/deleted; alternate template preview via `?view=` without reassignment.
3. **Elementor**: the cautionary tale — arbitrary include/exclude condition sets whose conflict resolution is **not officially documented anywhere**; only a publish-time warning exists; community sources (Nelio) say "the most recent template wins".
4. **Per-field typing**: Elementor's model is **groups** (Post/Archive/Site — the picker's taxonomy) × **categories** (text/image/url/… — per-field filtering); Shopify pairs a closed inventory of types with per-setting compatibility (`image_picker` ← only `file_reference`) and rendering filters per type.
5. **Mixed text + dynamic**: Shopify interpolates **typed tokens inside free text** (up to 50 per setting); Elementor's dynamic tag **replaces** the whole value, forcing Before/After/Fallback workarounds, with community-documented breakage in cross-site copy/paste. The model to adopt is Shopify, not Elementor.
6. **Escaping**: only Shopify defines a real contract (escape-by-default, opt-in `escape` filters, `_html` keys); Elementor documents escaping for exactly one tag. **The token's type must determine escaping.**
7. **Invalidation**: WordPress renders per request (page caching is plugin territory); Shopify renders server-side and caches the rendered HTML, with TTL/purge **not documented**; Elementor renders on the fly and its caching experiment **cannot explicitly cache elements with dynamic tags**.
8. **Verdict for the repo**: an ordered chain (per-entity → per-category → type default → hard-coded view), Shopify-style explicit override, an Elementor-style groups×categories picker with typed tokens in free text, escaping per token type, defined behavior for a missing source, preview on a real entity (`?view=` + the "Preview Dynamic Content As" pattern).
9. **Caching**: keep route-level revalidation like `revalidateContent()` — publishing a template revalidates its type's route patterns; entity changes are already covered by the existing scopes; the one trap to design away is caching rendered template HTML keyed on the template without the entity.
10. **Poorly documented everywhere** (stated explicitly in the file): Elementor's effective conflict-resolution rule, its tag storage format and escaping contract, Shopify's HTML cache TTL, WordPress' hybrid PHP/block rules.

**Warnings that go into the final spec**: Elementor's actual conflict-resolution rule is officially undocumented — every statement in the spec must carry the "community source" caveat; reusing the automations `{{ }}` engine stays open by design (this research documents the target model — Shopify-style interpolation — without choosing the implementation: that belongs to the "Composing free text and dynamic values" and "Resolution pipeline, cache and security" tickets).
