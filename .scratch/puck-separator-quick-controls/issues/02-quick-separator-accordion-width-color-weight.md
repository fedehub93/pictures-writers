# 02: Quick Separator accordion with Width, Color and Weight

**What to build:** Give the Separator a friendly **Separator** accordion as the first group inside its single `styles` field, open by default, with Width, Color and Weight shortcuts that edit the same canonical Size and Decoration values as the shared groups below, so quick edits and the advanced surface always agree.

**Blocked by:** 01 — Colour the line with base-only Decoration

**Status:** done

- [x] The shared styles-field adapter supports a block-specific leading quick accordion without duplicating shared group rendering; existing blocks keep their current group order and behaviour.
- [x] The Separator's `styles` field renders the **Separator** accordion first with the palette's Separator icon and open by default, followed by Layout (display-only), Size, Spacing and Decoration; Animation remains last.
- [x] Width writes `styles.base.size.width`, Color writes `styles.base.decoration.backgroundColor` and Weight writes `styles.base.size.height` at the selected Breakpoint, preserving sibling groups and state overrides.
- [x] Values authored through the shared Size or Decoration group appear in the quick controls, and quick edits appear in the shared groups; resets clear only the current Breakpoint value.
- [x] Empty quick controls show the existing defaults as placeholders: Width 100%, Weight 2px, Color the theme border; controls follow the responsive Breakpoint ladder.
- [x] The quick accordion participates in the panel's exclusive accordion set, keeps the shared style-group row padding and separators, and keeps the interaction with selection changes consistent with the other groups.
- [x] Panel tests cover accordion order/open state, canonical writes and reads across Breakpoints, reset and defaults; existing style-group and field-grammar tests pass.
- [x] Lint, typecheck, relevant Puck tests and the agent production build check pass.

## Comments

**2026-12-28 — commit `a808bd78`**

`createStylesField`/`createStyleBaseField` now accept an optional leading `quick` field, rendered in the same padded `data-style-group` row before the shared groups with the full style tree and whole-tree write-back. The Separator config uses it for `separatorQuickControlsField`, a **Separator** accordion with the palette's `SeparatorHorizontalIcon`, open by default, exposing Width (`size.width`), Color (`decoration.backgroundColor`) and Weight (`size.height`) at the selected Breakpoint; the quick controls read the responsive cascade, show the 100% / theme-border / 2px defaults as placeholders, preserve sibling groups and `styles.states`, and reset only the current Breakpoint value. The render now resolves the desktop defaults per property (`resolveSeparatorSize`), so resetting Weight or Width falls back to the 2px rule and full width instead of dropping to the 1px minimum. Panel tests cover the accordion order/open/exclusive/selection-reset behaviour, canonical writes and reads across desktop/tablet/mobile, shared-to-quick agreement, resets for all three controls, and placeholders; render-pipeline covers the reset fallback. No Prisma or document migration.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run test:puck` — 91 files, 1123 tests passed
- `npm run test:run` — 368 files, 3527 tests passed
- `npm run build:agent` — passed
