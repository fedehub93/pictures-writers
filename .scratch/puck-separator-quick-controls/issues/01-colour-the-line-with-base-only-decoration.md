# 01: Colour the line with base-only Decoration

**What to build:** Make the Separator's visible rule a decoration surface and expose the shared Decoration group on the Separator in its base-only form, so an author can change the divider's Background color (and advanced opacity, border and radius) without a new prop, while a Separator with no authored decoration keeps the theme border look.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The Separator exposes the shared Decoration group after Layout, Size and Spacing in its `styles` field, in the base-only form with no Hover controls.
- [x] The inner rule carries the decoration class and variables, so opacity, Background color, border and radius paint the visible line; the block root keeps the box, layout, animation, CSS ID and selection ref.
- [x] Without an authored colour, the printed rule computes to the theme border colour and existing Separator documents render unchanged.
- [x] An authored `styles.base.decoration.backgroundColor` wins on the line at the selected Breakpoint.
- [x] No Decoration Hover state, selector or preview class is introduced for the Separator; the painted surface stays the inner rule.
- [x] Editor and public render paths emit the same markup for default and decorated Separators.
- [x] Field availability/grammar tests, style-field tests, editor/public render-pipeline tests and computed-style tests cover the behaviour above, with no Prisma or document migration.
- [x] Lint, typecheck, relevant Puck tests and the agent production build check pass.

## Comments

**2026-12-28 — commit `b6df1389`**

The Separator now exposes `decorationBaseGroupField` after Layout, Size and Spacing, so `styles.base.decoration` is editable in its base-only form without Hover. `renderSeparatorBlock` resolves the decoration group and passes its variables to `SeparatorBlockUi`, which attaches `puck-deco` and the `puck-separator-line` starting-look class plus the decoration variables to the inner rule; the block root keeps the box, layout, animation, CSS ID and selection ref. `.puck-separator-line` declares only `--bgc-d: var(--border)` after the decoration reset (ADR-0045), so the default line computes to the theme border and an authored colour wins inline at its Breakpoint; the render emits no hover decoration variables or preview classes. ADR-0045 gained a revision note and ADR-0056 links back to it. Tests extend the style-field availability and write coverage, the editor/public render-pipeline parity checks, the inner-rule/root split, the starting-look stylesheet invariant and the computed default/authored line colour. No Prisma or document migration.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run check:doc-citations` — 110 docs, 0 broken citations
- `npm run test:puck` — 91 files, 1113 tests passed
- `npm run test:run` — 368 files, 3518 tests passed
- `npm run build:agent` — passed
