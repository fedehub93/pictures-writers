# Dynamic values compose as raw-string tokens with a closed grammar

**Status**: accepted

A page template's fields must mix authored content with content that belongs to the rendered entity: a heading that shows the post's title, a price, the site name. This records how the two combine and how the combination is stored — the composition decision of the dynamic-templates effort. One mechanism serves every field kind: a text field holds free text with tokens inline; a whole-value field (an image, a link target) holds authored content or exactly one dynamic value of the compatible category, never a mixture, stored like a Smart link as a discriminated union resolved at render. The field's type decides which the picker offers; the interpolation semantics never differ.

Tokens are raw text in the stored value — `Read more about {{ post.title }}` — inside the stored string of a plain prop or inside the HTML text nodes of a Content field. The grammar is closed: a token is exactly `{{ <sourceKey> }}` where the key is one of the typed registry's dynamic sources (ADR-0057); free paths (`{{ post.authors[0] }}`), indexing and filters are not part of the language, and each source renders with the formatting fixed in the registry — the price token yields a formatted price, the date token a localized date. A token the resolver does not recognize — mistyped, pasted from another context, or retired from the registry — renders as the literal text it is, never an error and never a hole in the page. `\{{` is reserved as future escape syntax, so an escape hatch can be added without breaking stored documents.

The Content field is inline Tiptap rich text (ADR-0041), so a token there is plain text in the Tiptap document, not a schema node: the canvas renders the token as a chip through a view-only ProseMirror decoration, and the picker inserts the token text at the caret. This keeps the shared schema untouched — Tiptap drops document nodes it does not know, so a custom token node would lose content whenever its extension was absent — and lets the existing marks (bold, highlight, link) apply to a token exactly as to any other text. In the canvas the values are resolved against the sample entity; the `{{ }}` syntax is visible only in the field.

Resolution is a new resolver in the templates module, not a reuse of `src/modules/automations/lib/interpolate.ts`: the vocabulary differs (the registry's sources, not `input/payload/run/step`) and so does the trust model (editorial content, escaped per token type, never raw HTML). It shares the delimiters and the two semantic rules the automations engine already established — a value that is exactly one token resolves to the source's typed value, a mixed string resolves to text — so behavior stays uniform across the app. Smart links compose rather than compete: a link's label is a text field and takes tokens (`Read more about {{ post.title }}`), while its target stays whole-value — a static Smart link or a single URL source, never tokens inside a mixed URL.

## Considered options

- **Value-only everywhere** (a static/dynamic toggle per field, like Smart links). Rejected: a heading that says "Read more about *title*" cannot be authored, which is the primary use case; the competitor research had already picked Shopify's typed tokens in free text over Elementor's whole-value substitution.
- **Structured segments** (`{ segments: [{ text }, { source }] }`, or a custom Tiptap node). Rejected: it changes the type of every text prop, makes migrations rewrite objects instead of text, degrades worse on copy/paste between pages and templates, complicates i18n, and in rich text requires a schema change with real data-loss risk on downgrade. Its type safety is recovered by save-time validation; its extensibility (per-token fallback, metadata) is protected by reserving syntax space instead.
- **Reusing the automations interpolation engine**. Rejected as code, adopted as semantics: a different vocabulary and trust model. The shared piece, if any, emerges when the second module imports it, per the repo's shared-code convention.
- **A custom Tiptap token node** for rich text. Rejected for the schema-fragility reason above; a view-only decoration over plain text gives the chip without touching the document.

## Consequences

- Every existing text prop is already in its final stored form: no block migration, and every string in a template's `puckData` is tokenizable without per-field wiring.
- Text that legitimately displays `{{ }}` (a Text block documenting the syntax) interpolates when the key is registered; v1 documents this as a known limitation, with `\{{` held in reserve.
- A hand-typed token can be wrong (the picker is the intended path); how strictly saving validates it — block, warn, or pass — is decided with the picker prototype and the spec.
- A per-token fallback or per-occurrence formatting would be a deliberate grammar extension, not a stored field; the behavior when a source resolves to nothing is the resolution pipeline's decision.
- Styling applies to the occurrence (marks over the token text), never to the source; always-on source styling is out of v1.
- The terminology (Dynamic value, Dynamic source, Token) is recorded in `GLOSSARY.md` "Page templates"; the planning context is the wayfinder map in `.scratch/dynamic-templates/`.
