# 11: Token grammar and pure resolver

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the single new seam the whole feature tests through: the pure resolver over (document, sources map) → resolved document, implementing [ADR-0058](../../../../docs/adr/0058-dynamic-values-compose-as-raw-string-tokens-with-a-closed-grammar.md). The closed grammar `{{ sourceKey }}` (no free paths, no indexing, no filters); a value that is exactly one token resolves to the source's typed value, a mixed string resolves to text; an unrecognized token — mistyped, pasted, retired — renders as the literal text it is, never an error; `\{{` is reserved (renders literally today). The walk handles both stored forms: tokens inside plain string props and inside the HTML text nodes of Content fields (escaped at substitution by the escaper the registry fixes for the source), and the whole-value Smart-link-style unions of image and link fields. Formatters are fixed per source in the registry (localized date, formatted price). The automations interpolation engine is **not** imported — its semantics are adopted, its code is not. Delivered with the hostile-input unit suite.

**Blocked by:** 09 (Schema, registry skeleton and page types).

**Status:** ready-for-agent

- [ ] Grammar suite: token in a plain prop, token inside Content-field HTML (escaped at substitution), exact-single-token → typed value, mixed string → text, whole-value union, unrecognized token → literal, `\{{` → literal
- [ ] Hostile inputs resolve inert: entity values containing markup, hand-typed tokens, injection attempts through every field kind (text prop, Content HTML, image URL, link target)
- [ ] The resolver is pure — no IO, no database — and demoable through its suite alone
- [ ] Lint, typecheck and the test suite are green
