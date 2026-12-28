# 03: Gap and Alignment quick controls

**What to build:** Complete the Separator quick accordion with Gap and Alignment controls over the canonical Spacing margins: a single Gap for space above and below, and a Left/Center/Right alignment that works in any parent and can override a wider Breakpoint.

**Blocked by:** 02 — Quick Separator accordion with Width, Color and Weight

**Status:** ready-for-agent

- [ ] The quick accordion exposes the final order Width, Alignment, Color, Weight, Gap, with Alignment as the Left/Center/Right segmented control and Gap as one unit control.
- [ ] Gap reads the effective top and bottom margins at the selected Breakpoint; when they differ it shows a mixed state; editing it sets both `marginTop` and `marginBottom` at the current Breakpoint and reset clears both.
- [ ] Alignment writes both horizontal Spacing margins explicitly at the current Breakpoint: Left `0px`/`0px`, Center `auto`/`auto`, Right `auto`/`0px`; the margin values work as a left, centered or right-aligned rule in block, flex and grid parents.
- [ ] Selecting Left at a narrower Breakpoint overrides a wider Center or Right alignment instead of inheriting it; resetting Alignment clears both horizontal margins at the current Breakpoint so wider values or defaults apply.
- [ ] When horizontal margins do not match Left, Center or Right, Alignment shows a custom/mixed state without rewriting them until the author chooses a value.
- [ ] Shared Spacing reflects quick Gap and Alignment edits and vice versa, preserving other margins and state overrides.
- [ ] Panel tests cover Gap mixed/edit/reset, Alignment custom/mixed, all three explicit encodings, wider-Breakpoint inheritance and reset; existing Spacing and field tests pass.
- [ ] Lint, typecheck, relevant Puck tests and the agent production build check pass.
