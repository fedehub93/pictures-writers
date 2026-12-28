# 02: Quick Separator accordion with Width, Color and Weight

**What to build:** Give the Separator a friendly **Separator** accordion as the first group inside its single `styles` field, open by default, with Width, Color and Weight shortcuts that edit the same canonical Size and Decoration values as the shared groups below, so quick edits and the advanced surface always agree.

**Blocked by:** 01 — Colour the line with base-only Decoration

**Status:** ready-for-agent

- [ ] The shared styles-field adapter supports a block-specific leading quick accordion without duplicating shared group rendering; existing blocks keep their current group order and behaviour.
- [ ] The Separator's `styles` field renders the **Separator** accordion first with the palette's Separator icon and open by default, followed by Layout (display-only), Size, Spacing and Decoration; Animation remains last.
- [ ] Width writes `styles.base.size.width`, Color writes `styles.base.decoration.backgroundColor` and Weight writes `styles.base.size.height` at the selected Breakpoint, preserving sibling groups and state overrides.
- [ ] Values authored through the shared Size or Decoration group appear in the quick controls, and quick edits appear in the shared groups; resets clear only the current Breakpoint value.
- [ ] Empty quick controls show the existing defaults as placeholders: Width 100%, Weight 2px, Color the theme border; controls follow the responsive Breakpoint ladder.
- [ ] The quick accordion participates in the panel's exclusive accordion set, keeps the shared style-group row padding and separators, and keeps the interaction with selection changes consistent with the other groups.
- [ ] Panel tests cover accordion order/open state, canonical writes and reads across Breakpoints, reset and defaults; existing style-group and field-grammar tests pass.
- [ ] Lint, typecheck, relevant Puck tests and the agent production build check pass.
