# 11: Token grammar and pure resolver

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the single new seam the whole feature tests through: the pure resolver over (document, sources map) → resolved document, implementing [ADR-0058](../../../../docs/adr/0058-dynamic-values-compose-as-raw-string-tokens-with-a-closed-grammar.md). The closed grammar `{{ sourceKey }}` (no free paths, no indexing, no filters); a value that is exactly one token resolves to the source's typed value, a mixed string resolves to text; an unrecognized token — mistyped, pasted, retired — renders as the literal text it is, never an error; `\{{` is reserved (renders literally today). The walk handles both stored forms: tokens inside plain string props and inside the HTML text nodes of Content fields (escaped at substitution by the escaper the registry fixes for the source), and the whole-value Smart-link-style unions of image and link fields. Formatters are fixed per source in the registry (localized date, formatted price). The automations interpolation engine is **not** imported — its semantics are adopted, its code is not. Delivered with the hostile-input unit suite.

**Blocked by:** 09 (Schema, registry skeleton and page types).

**Status:** done

- [x] Grammar suite: token in a plain prop, token inside Content-field HTML (escaped at substitution), exact-single-token → typed value, mixed string → text, whole-value union, unrecognized token → literal, `\{{` → literal
- [x] Hostile inputs resolve inert: entity values containing markup, hand-typed tokens, injection attempts through every field kind (text prop, Content HTML, image URL, link target)
- [x] The resolver is pure — no IO, no database — and demoable through its suite alone
- [x] Lint, typecheck and the test suite are green

## Comments

**2026-12-29 — landed in `833db055`** (`feat(templates): resolve dynamic values and their token grammar`).

What landed:

- **Pure resolver** (`src/modules/templates/lib/resolve-dynamic-values.ts`): `resolveDynamicValuesInPuckData(document, sources)` clones the document and walks it recursively (content, nested props, slots and zones). Closed grammar `{{ sourceKey }}` (`[A-Za-z0-9_][A-Za-z0-9_.-]*`), optional whitespace inside braces, no paths/indexing/filters; unrecognized and `\{{` tokens stay literal. Exact single token returns the source's typed value; mixed strings resolve to text; null sources render empty text; substituted values are never re-tokenized. Content-field HTML (`text` prop of Text/Heading, ADR-0041) processes only text nodes, copies tags verbatim (attribute tokens are never interpolated) and substitutes the source's escaped `html` form; plain props stay text for React to escape. Whole-value image/link unions resolve to the Image block value / resolved-link shape and drop extraneous props.
- **Sources map contract** (`src/modules/templates/lib/dynamic-sources.ts`): serializable plain-data entries keyed by source key, carrying category, typed value and pre-escaped `html` produced by the per-source escaper when the map is built (canvas metadata cannot carry functions); `dynamicTextSource` / `dynamicUrlSource` / `dynamicImageSource` builders, ref shapes and guards, URL/image validation through the shared safe-href rule.
- **Registry formatters** (`src/modules/templates/lib/dynamic-formatters.ts`, `registry.ts`): `DYNAMIC_SOURCE_FORMATTERS.localizedDate` and `.price` fix localized dates and formatted prices per source; `DynamicSourceDefinition` records the per-source formatter/escaper contract ticket 13 fills.
- **Shared URL rule** (`src/shared/lib/safe-url.ts`): `isSafeLinkHref` / `isSafeImageSrc` extracted from the rich-text link mark (`src/puck/fields/rich-text/link.ts` re-exports the same predicate and protocols) so rich text and dynamic links validate identically.
- **Suites** (`src/modules/templates/lib/__tests__/`): grammar suite plus the hostile-input suite (markup in plain props and Content HTML, attribute tokens, image/link URL schemes including `javascript:`/`data:`/`vbscript:`/control-char/protocol-relative/backslash, extraneous union fields, prototype keys, malformed sources, hand-typed tokens). The automations interpolation engine is not imported.

**Code review (two-axis, standards + spec)** found no hard standard violations after fixes; its findings were closed in the same work before commit: relative imports replaced with path aliases; the resolver now consumes the shared ref guards instead of duplicating them; repeated category switches collapsed; per-source escaper made reachable through the pre-escaped `html` field (with a custom-escaper test); static Smart-link targets (`url`/entity ids) kept whole-value while labels resolve; Content-field identity is field-aware (`text` prop) instead of markup sniffing, so plain props with markup-looking text stay unescaped and bare Content tokens stay text. Judgement calls kept: `DynamicLinkRef` is a separate Smart-link-style union until the link field admits chips (ticket 14); the rich-text link predicates remain re-exported for existing callers.

**Verification output.** Resolver suites: 2 files, 25 tests passed (`npm run test:unit`); targeted unit run with registry + rich-text link suites: 4 files, 39 tests passed. Full suite `npm run test:run` → 378 files, 3643 tests, 0 failures; `npm run lint` exit 0; `npm run typecheck` exit 0. No browser probe or `build:agent`: routing, config and Prisma are untouched.
