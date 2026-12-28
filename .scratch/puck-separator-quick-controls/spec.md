# Separator quick controls

**Status:** `ready-for-agent`

## Problem Statement

The Separator block only exposes the shared Layout (display-only), Size and Spacing groups. An author who wants the divider in another colour, or a quick way to set its width, thickness, vertical gap or horizontal placement, has to open generic CSS-oriented groups and compose workarounds: the colour has no control at all on this block, and alignment has to be done by hand through left/right auto margins in Spacing. Changing the colour is impossible without a code change.

The generic groups are useful for fine control, but they are not the friendly starting point a divider needs. Other builders, such as Elementor, put the divider's common decisions in dedicated content/style controls while keeping a generic advanced surface for everything else. The Separator should give authors that same shortcut surface without creating a second stored value for the same box: the editor has one Separator box, and its shared groups already describe that box.

## Solution

Add an author-facing **Separator** quick-control accordion as the first group inside the Separator's existing `styles` field. The accordion is open by default and offers **Width, Alignment, Color, Weight and Gap** in that order, with the same compact panel controls and reset affordances as the style groups.

Every quick control is a shortcut over the existing canonical style values, not a new prop or stored shape. Width or Weight changes update Size; Color updates Decoration; Gap and Alignment update Spacing; and the shared Layout, Size, Spacing and Decoration groups stay below as the generic surface, reflecting the same values. Tunable settings follow the selected Breakpoint and the usual desktop → tablet → mobile cascade. When nothing is authored the controls show the existing behaviour: Width 100%, Weight 2px, Gap 0, Color the theme border, Alignment Left.

The Color control paints the line itself rather than its wrapper box, and the shared Decoration group becomes available on the Separator in its base-only form, without Hover, like Image. The generic groups remain the place for advanced decoration such as opacity, border and radius, and all existing Separator documents keep rendering unchanged.

## User Stories

1. As an author, I want a quick Separator section at the top of the properties panel, so that the common divider decisions are the first thing I see when I select a Separator.
2. As an author, I want the quick section open by default, so that I can change the divider immediately without opening a collapsed row.
3. As an author, I want a Width control, so that I can make the divider narrower than its container without opening Size.
4. As an author, I want a Weight control, so that I can make the line thicker or thinner without knowing that thickness is Size height.
5. As an author, I want a Color control, so that I can change the divider colour without adding a new block or writing code.
6. As an author, I want a single Gap control, so that I can add space above and below the divider in one edit.
7. As an author, I want Left, Center and Right alignment choices, so that a narrower divider can be placed across its container without setting margin-left and margin-right by hand.
8. As a responsive author, I want the quick controls to follow the Breakpoint selected in the editor toolbar, so that I can override Width, Alignment, Gap, Weight or Color at tablet and mobile while wider values keep cascading down.
9. As an author, I want the quick controls to show the existing defaults as placeholders when nothing is authored, so that I understand what the divider will look like before editing it.
10. As an author, I want a reset dot on each quick control that is authored at the current Breakpoint, so that I can return that value to inheritance or its default one property at a time.
11. As an author, I want the quick controls to be concise editor aliases, so that choosing Weight changes Size height in the shared Size group too, with no contradictory value hiding underneath.
12. As an author, I want edits made in the shared groups to appear in the quick controls as well, so that both surfaces always describe the same Separator.
13. As an author, I want the shared Layout, Size, Spacing and Decoration groups to remain available below the quick section, so that I can still reach advanced values such as responsive visibility, max width, padding, border, radius and opacity.
14. As an author, I want Gap to show a mixed state when the top and bottom margins differ, so that asymmetric spacing authored through Spacing is not misrepresented as one value.
15. As an author, I want editing Gap to set the top and bottom margins together, so that the common symmetric case stays quick, while asymmetric spacing remains possible in Spacing.
16. As an author, I want resetting Gap to clear both vertical margins at the current Breakpoint, so that spacing returns to inheritance in one click.
17. As an author, I want Alignment to show a custom or mixed state when horizontal margins do not match Left, Center or Right, so that manual spacing is not silently rewritten until I choose an alignment.
18. As an author, I want choosing an alignment to overwrite the horizontal margins at the current Breakpoint, so that the divider lands where I asked.
19. As an author, I want Left chosen at a narrower Breakpoint to write explicit zero horizontal margins, so that it actually overrides a wider Center or Right alignment instead of inheriting the wider auto margins.
20. As an author, I want resetting Alignment to clear the horizontal margins I authored at the current Breakpoint, so that alignment returns to the wider Breakpoint's value or to the default.
21. As an author, I want the Color control to paint the visible rule and not the empty wrapper box, so that changing colour produces exactly the line colour I expect.
22. As an author, I want a Separator with no authored colour to keep the theme's border colour, so that existing pages look unchanged after the feature ships.
23. As an author, I want the shared Decoration group on the Separator to be base-only without Hover controls, so that I am not offered a state that a non-interactive divider does not paint on its root.
24. As an author, I want Decoration opacity, border and radius to apply to the visible rule, so that advanced styling paints the same surface as Color.
25. As an author, I want the Separator's Display visibility, CSS ID and Animation controls to keep working as before, so that the new quick controls do not regress existing capabilities.
26. As an author, I want the quick accordion to participate in the panel's exclusive accordion behaviour and reset its open state on selection change like every other accordion, so that the panel stays predictable.
27. As an author, I want the Separator panel's groups to keep the same padded rows and separators as other style groups, so that the new section does not look bolted on.
28. As a returning author, I want existing Separator documents with no new values to render identically and need no migration, so that publishing this change does not alter saved pages or Site regions.
29. As a developer, I want the quick controls to write exclusively into the canonical style tree, so that the render path, responsive ladder, resets and existing style getters need no parallel model.
30. As a developer, I want no new stored prop for the Separator quick controls, so that reset, responsive overrides and future migrations cannot diverge between two representations of the same box.
31. As a developer, I want the Separator's editor canvas and public render to keep producing the same markup, so that the canvas preview remains faithful to the published page.
32. As a maintainer, I want the decision recorded in ADR 0056 and the term Quick control defined in the glossary, so that future changes understand why the controls are aliases rather than a separate prop.
33. As a maintainer, I want the feature covered at the existing style-field panel seam and the editor/public render seam, so that tests exercise author-visible behaviour without adding internal seams.
34. As a keyboard user, I want the Alignment selector and all quick inputs to be operable with the same panel controls used elsewhere, so that the feature does not introduce an inaccessible custom widget.

## Implementation Decisions

- **One stored model, no new prop.** The Separator keeps its single `styles` prop and the canonical style tree. No `separator` prop or new field shape is added. The quick accordion is a block-specific presentation group placed before the shared style groups inside the same `styles` field.
- **Alias mapping.** In `styles.base`:
  - Width writes `size.width`.
  - Weight writes `size.height`.
  - Gap writes `spacing.marginTop` and `spacing.marginBottom` together at the current Breakpoint.
  - Alignment writes `spacing.marginLeft` and `spacing.marginRight` at the current Breakpoint: Left `0px` / `0px`, Center `auto` / `auto`, Right `auto` / `0px`.
  - Color writes `decoration.backgroundColor`.
  All values are responsive using the existing Breakpoint model and preserve sibling groups and state overrides when updated.
- **Panel composition.** The Separator's `styles` field renders a leading quick accordion labelled **Separator** with the palette's Separator icon, open by default, followed by the existing Layout (display-only), Size, Spacing and Decoration groups in their canonical order. Animation remains the block field after `styles`. The group rows keep the shared style-field wrapper padding, separators and accordion-coordinator behaviour; the quick section participates in the same exclusive accordion set and lazy content rendering.
- **Quick controls.** The field order is Width, Alignment, Color, Weight, Gap. Width, Weight and Gap use the existing unit input control; Alignment uses the existing segmented control with Left, Center and Right; Color uses the existing colour input. Each control has the shared property header/reset affordance. The shared field adapter must allow a block to contribute a leading alias group without duplicating the shared group rendering logic.
- **Defaults and states.** Placeholders show Width 100%, Weight 2px, Gap 0, Color the theme border and Alignment Left when nothing is authored. Gap detects differing effective vertical margins and presents a mixed state; editing it sets both margins for the current Breakpoint; its reset clears both at that Breakpoint. Alignment detects horizontal margins that do not match one of the three choices and presents a custom/mixed state; choosing an alignment overwrites both horizontal margins at the current Breakpoint; its reset clears both so wider values or defaults apply.
- **Decoration surface.** The Separator's inner rule, not the block root, is the decoration surface. It carries the Decoration variables and class so opacity, border and radius apply to the line; authored Color arrives as the inline decoration background variable. When no color is authored the rule falls back to the theme border through the block's starting-look class/variable mechanism (ADR 0045), preserving existing appearance without inline defaults. The root still carries the box, layout, animation, CSS ID and selection ref.
- **Base-only Decoration.** The Separator exposes the shared Decoration group in its base-only form, matching the Image pattern: no Hover controls, no hover state variables or preview on the root, because the painted surface is the inner rule rather than the Block root.
- **Default props and compatibility.** Existing Separator defaults (full-width, 2px rule) remain. Absent decoration, spacing and layout values behave as before; existing documents require no migration and no Prisma change.
- **Documentation.** ADR 0056 records this decision and the glossary defines the Quick control term.

## Testing Decisions

- A good test asserts author-visible behaviour: the values written into the canonical style tree when a panel control changes, the values shown when the tree is read back, and the markup/computed style of the rendered Separator in editor and public paths. Tests should not assert private helper shapes or component internals.
- **Panel seam.** Use the existing custom-field mounting harness and the real Separator `styles` field from the editor component config, with the mocked Puck viewport/selected item. Verify:
  - the quick Separator accordion is present first and open by default, with the shared groups ordered after it; existing accordion coordination and style-group row tests continue to pass;
  - each quick control reads and writes the expected `styles.base` property at desktop, tablet and mobile and preserves sibling groups and state overrides;
  - edits made through shared Size, Spacing and Decoration are reflected in the quick controls, and quick edits are reflected in the shared controls;
  - reset behaviour clears only the current Breakpoint value, Gap mixed/edit/reset behaviour, and Alignment custom/mixed plus explicit Left/Center/Right encoding at narrower Breakpoints;
  - the block field grammar/availability tests include the new Decoration group and still require Animation after styles.
- **Render seam.** Use the existing editor/public render-pipeline parity seam and the shared stylesheet computed-style harness. Verify:
  - both editor and public paths emit the same Separator markup for default and authored width, weight, gap, alignment, colour and decoration values;
  - the visible rule carries the decoration surface and variables while the block root keeps the box, layout, animation, id and selection ref;
  - with no authored colour the computed line colour is the theme border, and an authored Background color wins;
  - the Separator exposes no Decoration Hover state/class/preview and existing animation and display behaviour remain intact.
- Prior art: the existing style-base-fields field tests, style-group-rows and style-group-accordions presentation tests, decoration-hover field/CSS tests, render-pipeline parity tests, inline-root tests, style-tree parity cases and block-field-grammar tests.
- Verification includes lint, typecheck, the relevant Puck test suites and the full test suite. Because the block config changes, finish with the agent production build check required by the project workflow.

## Out of Scope

- Centered text or icon in the middle of the divider, content fields for that centre slot, and the conditional typography accordion that would appear when text is present.
- Non-solid line styles (dashed, dotted, double) and the divider Style selector.
- Hover or other visual states for Separator decoration.
- A shared Layout alignment/`align-self` control for other blocks; alignment here is the Separator quick control over horizontal spacing margins.
- Changes to the behaviour of Size, Spacing, Decoration or Layout on other blocks.
- New animation controls or changes to Animation presets.
- Prisma, API, publishing, revalidation or document migrations.
- Elementor parity beyond the agreed quick controls and existing shared style groups (for example custom CSS or CSS classes).

## Further Notes

- Decision record: ADR 0056, "Block quick controls are shortcuts over the shared style groups". Glossary term: Quick control.
- Existing shared groups remain the advanced surface; the quick accordion does not duplicate their controls in a second stored shape, and no migration is required.
- Alignment uses horizontal auto margins because it works in block, flex and grid parents, unlike `align-self`.
- The Color quick control and the shared Decoration group both edit `styles.base.decoration.backgroundColor`; the shared group also owns opacity, border and radius on the same inner rule.
