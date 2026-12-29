# Composing free text and dynamic values

Type: grilling
Status: resolved
Blocked by: 01, 02, 03

## Question

How do **free text and dynamic values** combine in one and the same field? The roads:

- (a) **Value-only**: the field is either entirely static or entirely dynamic (toggle/swap, like the existing SmartLinks).
- (b) **Mixed via tokens**: free text with interpolated tokens, e.g. `Read {{ post.title }} by {{ post.authors[0] }}` — a pattern already present in the repo as an engine (`src/modules/automations/lib/interpolate.ts`, used for emails).
- (c) **Hybrid by field kind**: simple fields (image, link) value-only; text fields mixed via tokens.

To evaluate, with pros and cons **in scalability terms**:

- UX for the non-technical user (the Elementor screenshot in the "Elementor attachments from the user" ticket shows free text and tags coexisting).
- **Typing**: an image field cannot contain text tokens; how the source-per-type filter reconciles with composability.
- **The format saved in `puckData`** and future migrations (precedents: `scripts/migrate-puck-*.ts`) — hard to reverse.
- **Security/escaping**: entity content is untrusted; no raw HTML; tokens inside URLs (images, links) need validation.
- Rendering in the **canvas/preview** (tokens visible? resolved?).
- Future i18n and copy/paste of blocks between pages/templates.
- Interaction with the existing **SmartLinks** (a link's dynamic label?).

Consult the competitor research findings (how Elementor does it and its known problems — branch `research/competitors`) and the fork findings (what is practical in fields — branch `research/puck-fork`). Call `grilling` + `domain-modeling`. Probable ADR: the saved data format is hard to reverse.

## Answer

Resolved 2026-12-28 via grilling; all questions confirmed by the user across two rounds (the second corrected a wrong fact: the text blocks' Content fields are inline Tiptap rich text, not plain strings). ADR-0058 records the hard-to-reverse core; `GLOSSARY.md` "Page templates" gains **Token** and a sharpened **Dynamic value**.

1. **One mechanism, hybrid by field kind** (Q1): text fields hold free text with tokens inline (the Shopify model the competitor research adopted); whole-value fields (image, link target) hold authored content or **exactly one** dynamic value of the compatible category — the single-token special case of the same interpolation semantics, stored as a Smart-link-style discriminated union. No second toggle mechanism: the field type only decides what the picker offers and admits.
2. **Storage = raw string** (Q2, ADR-0058): tokens are `{{ post.title }}` inside the stored string — inside the HTML text nodes for Content fields. No block migration (every existing text prop is already in final form); copy/paste between pages and templates degrades to literal text; i18n sees strings with tokens; future `migrate-puck-*` scripts diff text, not objects. Structured segments rejected: type churn on every text prop, object-rewriting migrations, and a Tiptap schema change with real data-loss risk on downgrade (Tiptap drops unknown nodes).
3. **Closed grammar** (Q3): a token is exactly `{{ <sourceKey> }}` from the typed registry (ADR-0057); no free paths, no indexing, no filters in v1. Each source renders with formatting fixed in the registry (formatted price, localized date) — sources are pre-typed value providers, not raw field accessors.
4. **Fail-safe** (Q5): an unrecognized token — mistyped, pasted, retired from the registry — renders as literal text, never an error. `\{{` reserved as future escape syntax. Text legitimately displaying `{{ }}` interpolates when the key is registered: accepted v1 limitation, documented.
5. **Resolver** (Q4): new module in the templates domain; `src/modules/automations/lib/interpolate.ts` is not imported (different vocabulary — registry sources, not `input/payload/run/step` — and trust model — untrusted editorial content, escaped per token type) but its two semantic rules are adopted: a value that is exactly one token resolves to the typed value, a mixed string resolves to text. Uniform behavior app-wide.
6. **Rich text** (Q6): the Content field is inline Tiptap (ADR-0041), so the token is **plain text in the document**, rendered as a chip by a **view-only ProseMirror decoration**; the picker inserts token text at the caret. Zero schema change. Existing marks (bold, highlight, link) apply to a token as to any text — styling acts on the occurrence, not the source; always-on source styling is out of v1.
7. **Smart links** (Q7): a link's **label composes** with tokens; its **target stays whole-value** — a static Smart link or a single URL source (validated), never tokens inside a mixed URL.
8. **Canvas** (Q8): values resolve against the sample entity; the `{{ }}` syntax is visible only in the editing field. The concrete field/chip UX is the picker prototype's question.
9. **Terminology** (Q9): **dynamic source** (registry provider) / **token** (occurrence in a field value) / **dynamic value** (editor-facing feature name); "dynamic tag" — Elementor's term — is retired.

**Handed downstream**: the render behavior of a registered-but-unavailable source (e.g. a post source pasted into a product template) → "Resolution pipeline, cache and security"; save-time validation strictness for hand-typed tokens (block/warn/pass) → picker prototype + final spec; per-token fallback → future grammar extension, noted in ADR-0058.
