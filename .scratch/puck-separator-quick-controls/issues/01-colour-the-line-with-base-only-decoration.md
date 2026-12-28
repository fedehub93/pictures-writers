# 01: Colour the line with base-only Decoration

**What to build:** Make the Separator's visible rule a decoration surface and expose the shared Decoration group on the Separator in its base-only form, so an author can change the divider's Background color (and advanced opacity, border and radius) without a new prop, while a Separator with no authored decoration keeps the theme border look.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The Separator exposes the shared Decoration group after Layout, Size and Spacing in its `styles` field, in the base-only form with no Hover controls.
- [ ] The inner rule carries the decoration class and variables, so opacity, Background color, border and radius paint the visible line; the block root keeps the box, layout, animation, CSS ID and selection ref.
- [ ] Without an authored colour, the printed rule computes to the theme border colour and existing Separator documents render unchanged.
- [ ] An authored `styles.base.decoration.backgroundColor` wins on the line at the selected Breakpoint.
- [ ] No Decoration Hover state, selector or preview class is introduced for the Separator; the painted surface stays the inner rule.
- [ ] Editor and public render paths emit the same markup for default and decorated Separators.
- [ ] Field availability/grammar tests, style-field tests, editor/public render-pipeline tests and computed-style tests cover the behaviour above, with no Prisma or document migration.
- [ ] Lint, typecheck, relevant Puck tests and the agent production build check pass.
