# 03: Gap and Alignment quick controls

**What to build:** Complete the Separator quick accordion with Gap and Alignment controls over the canonical Spacing margins: a single Gap for space above and below, and a Left/Center/Right alignment that works in any parent and can override a wider Breakpoint.

**Blocked by:** 02 — Quick Separator accordion with Width, Color and Weight

**Status:** done

- [x] The quick accordion exposes the final order Width, Alignment, Color, Weight, Gap, with Alignment as the Left/Center/Right segmented control and Gap as one unit control.
- [x] Gap reads the effective top and bottom margins at the selected Breakpoint; when they differ it shows a mixed state; editing it sets both `marginTop` and `marginBottom` at the current Breakpoint and reset clears both.
- [x] Alignment writes both horizontal Spacing margins explicitly at the current Breakpoint: Left `0px`/`0px`, Center `auto`/`auto`, Right `auto`/`0px`; the margin values work as a left, centered or right-aligned rule in block, flex and grid parents.
- [x] Selecting Left at a narrower Breakpoint overrides a wider Center or Right alignment instead of inheriting it; resetting Alignment clears both horizontal margins at the current Breakpoint so wider values or defaults apply.
- [x] When horizontal margins do not match Left, Center or Right, Alignment shows a custom/mixed state without rewriting them until the author chooses a value.
- [x] Shared Spacing reflects quick Gap and Alignment edits and vice versa, preserving other margins and state overrides.
- [x] Panel tests cover Gap mixed/edit/reset, Alignment custom/mixed, all three explicit encodings, wider-Breakpoint inheritance and reset; existing Spacing and field tests pass.
- [x] Lint, typecheck, relevant Puck tests and the agent production build check pass.

## Comments

**2026-12-28 — commit `6ae23cbc`**

The Separator quick controls now expose the final order Width, Alignment, Color, Weight, Gap. Alignment is the shared `SegmentedControl` with Left/Center/Right, extended to accept an empty value so a custom margin pair shows no selection plus a Custom hint. Gap reads the cascaded `marginTop`/`marginBottom` values, shows a mixed placeholder when they differ, writes both at the current Breakpoint, and resets both; Alignment writes Left `0px`/`0px`, Center `auto`/`auto` and Right `auto`/`0px` at the current Breakpoint so a narrower Left overrides a wider Center or Right, and resets both horizontal margins at that Breakpoint without touching sibling margins, groups or `styles.states`. The shared spacing default is exported and reused instead of duplicated. No new stored prop or migration.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run test:puck` — 91 files, 1130 tests passed (feature work; full suite rerun after review cleanup)
- `npm run test:run` — 368 files, 3534 tests passed
- `npm run build:agent` — passed
