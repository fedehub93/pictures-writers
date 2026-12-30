# 01: Text transform in the shared Typography group

**What to build:** An editor selecting any block that exposes the shared Typography group gains a **Text transform** control offering None, UPPERCASE, lowercase and capitalize. The value is stored in the canonical style tree like every other typography property — per Breakpoint and per state (base and Hover) — is emitted as a Style variable on the block root, and is read by the stylesheet's typography ladder so it cascades desktop → tablet → mobile and inherits from an ancestor block until a block authors its own. The stored text is never changed: the transform is presentational and transforms resolved dynamic tokens in place at render. The control writes to the same canonical field all other typography controls use, so existing documents and stored content need no migration.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The Typography panel shows a Text transform control (None, UPPERCASE, lowercase, capitalize) with the shared property header and reset affordance; choosing a value writes it into the block's base typography at the current Breakpoint, choosing None or reset removes it, and the same works under the Hover state.
- [x] The value is emitted as a responsive typography Style variable on the block root for the base state and as the state-infixed variable for Hover; nothing is emitted when nothing is authored, and the canvas and public markup stay identical.
- [x] The stylesheet typography ladder sets `text-transform` from the variables in the base rule, the tablet and mobile media queries and the hover rules, with the same fallback chains as the other typography properties, and the transition list is left untouched because `text-transform` is not animated.
- [x] An unauthored Text transform inherits from an ancestor block (for example a Container set to uppercase reaches a child text block that authors no transform of its own), matching how the inherited typography values behave.
- [x] Every block that exposes the shared Typography group gains the control automatically (Heading, Text, Button, Container, collection blocks and region text blocks); blocks without Typography are unchanged; no inline Tiptap mark or toolbar button is added.
- [x] Tests at the existing style-field panel seam, the stylesheet ladder seam and the render-pipeline seam cover write/reset at Breakpoint and state, variable emission, the stylesheet rules and inheritance; existing typography tests stay green.
- [x] The glossary defines the Text transform term and captures that it is a presentational transform over the stored text.

## Comments

**2026-12-30 - landed in `453b13de`** (`feat(puck): add text transform to the shared Typography group`) with review follow-up `0c6848ee` (`fix(puck): normalize stored text transform values`), branch `feat/post-detail-blocks-01-text-transform-typography`.

What landed, per the ticket's scope:

- **Canonical field and panel control**: `TypographyProps` gains `textTransform?: TextTransform` (`uppercase | lowercase | capitalize`) with an `isTextTransform` guard; the shared Typography panel (`typography-view.tsx`) renders the Text transform select (None, UPPERCASE, lowercase, capitalize) with `PropHeader` and reset, writing/resetting through the existing style-tree handler at the selected Breakpoint and under the Hover state. Blocks that expose the shared Typography group gain it automatically; no Tiptap mark or toolbar button was added.
- **Variables and stylesheet**: `collectTypographyVars` emits `--tt-<breakpoint>` and `--tt-<state>-<breakpoint>` only when authored. `puck-base.css` adds `text-transform` to the `.puck-typo` base, tablet, mobile and hover rules with the same fallback chains as the other typography properties, resets `--tt-*` locally to `initial` (so an unauthored value inherits from an ancestor), and leaves the transition lists untouched.
- **Tests and docs**: new `typography-text-transform.test.tsx` covers panel write/reset at Breakpoint and Hover, the available-block invariant derived from the existing Typography controls, variable emission and render parity through editor/public configs, the stylesheet ladder/resets/transition exclusion and ancestor inheritance; `typography-hover.test.tsx` now includes `text-transform` in its property and reset assertions. `GLOSSARY.md` defines the Text transform term as a presentational transform over the stored text.

Code review (two-axis, commit `453b13de`):

- **Spec**: no missing, partial or wrong requirements, no scope creep; every ticket checkbox met.
- **Standards**: no hard violations. Judgement calls: the new select hand-rolls the `SelectField` shape (left as-is; `SelectField` has no labeled-options or clear sentinel), the test Select mock and mount helpers duplicate `layout-html-tag-field.test.tsx` (left as-is), and the stylesheet hover/reset tests overlap the extended hover suite (kept for the explicit text-transform chain assertion). Fixed in `0c6848ee`: replaced the unchecked cast with `isTextTransform` and normalized unknown stored values to None; changed a vacuous `.toBeDefined()` to `.not.toBeNull()`; replaced the hardcoded typography-block list with an invariant derived from the block's existing Font size control.

Verification output: `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` 114 docs (1 untracked), 0 broken citations; `npm run test:run` on `453b13de` 402 files, 3884 tests, 0 failures; after `0c6848ee`, `npm run test:unit -- src/puck/__tests__/typography-text-transform.test.tsx src/puck/__tests__/typography-hover.test.tsx src/puck/__tests__/typography-hover-field.test.tsx src/puck/__tests__/typography-line-height.test.tsx` 4 files, 76 tests, 0 failures. Browser probe was not run (panel and stylesheet behaviour is covered by the field and stylesheet tests). Pre-existing modified `docs/marketing/README.md`, `docs/marketing/email/newsletter.md`, untracked `.scratch/security/` and `docs/marketing/strategy/piano-ripresa-2027.md` were left untouched.
