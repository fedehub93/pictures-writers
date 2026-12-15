# Puck text styling: decorations, inline highlight, and paired line-height

Status: ready-for-agent

## Problem Statement

While recreating the legacy Home in the Puck editor, the Heading and Text blocks cannot reproduce parts of the legacy typography:

- The legacy hero highlights a phrase inside a paragraph with a rounded background colour. Heading and Text have no Decoration field at all, so an author cannot set a block-level background either, and the inline formatting toolbar has no way to paint a background behind a portion of authored text.
- Typography has no Line height control in the properties panel even though the stored typography shape, the style-variable renderer and the stylesheet ladder already carry a line-height value. With no paired default, every author who changes a font size would have to calculate and type a line height by hand, or leave it at the browser default.
- The font-size preset ladder stops at 5XL, while the legacy hero uses a 6xl-equivalent display size.

The author needs these capabilities inside the existing Puck blocks and styling pipeline, without coupling an Installation's visual identity to stored content. A future Installation must be able to present the same stored pages with its own highlight geometry and its own theme styles.

## Solution

Extend the two text blocks and the shared styling layer:

- Heading and Text gain the standard Decoration field, so block-level backgrounds, borders, radius and opacity are authored like on every other styled block. This is additive and does not change existing pages.
- The rich-text Content field gains an inline background-colour highlight mark. It is applied from the Block toolbar through a second colour control next to text colour, sharing the same colour panel and the same theme/palette/custom/reset options. The stored document carries the semantic highlight and its colour; the installation's stylesheet decides its geometry through theme CSS variables, so the content stays portable.
- Typography gains a Line height control. Font-size presets each carry a paired default line height derived at render time; an author who wants something else writes an explicit override. A 6XL font-size preset is added to the ladder.

## User Stories

1. As an author, I want Heading and Text to expose the standard Decoration field, so that I can style their block-level background, border, radius and opacity like any other block.
2. As an author, I want the Decoration field on Heading and Text to sit in the same panel position as on other blocks, so that the properties panel has one consistent grammar.
3. As an author, I want decoration values on Heading and Text to be responsive across Breakpoints, so that a background or radius can differ on mobile.
4. As a maintainer, I want existing Heading and Text documents without decoration to render exactly as before, so that adding the field needs no migration.
5. As a maintainer, I want Heading and Text to consume the same decoration variables and root class as other blocks, so that the canvas and the public page use one styling contract.
6. As an author, I want a Heading or Text block's decoration to apply to the whole block root, so that it is distinct from highlighting a portion of the text.
7. As an author, I want to select text inside a Heading or Text block and apply a background colour only to that portion, so that I can recreate the legacy phrase highlight without splitting the sentence into separate blocks.
8. As an author, I want a dedicated background-colour control in the Block toolbar, separate from the text-colour control, so that I can tell at a glance which colour I am changing.
9. As an author, I want the background-colour control to reuse the same colour panel as text colour, with theme colours, palette colours, a custom colour and a reset, so that learning one panel is enough.
10. As an author, I want choosing a theme colour for the highlight to emit a reference to the theme token, so that the highlight follows theme changes.
11. As an author, I want choosing a palette or custom colour for the highlight to persist that exact colour, so that my deliberate colour choice is preserved.
12. As an author, I want to remove a highlight from a selected run without removing its text, so that I can correct formatting safely.
13. As an author, I want the highlight mark to be a semantic mark in the stored rich text, so that the saved content describes what it means rather than how many pixels of padding to use.
14. As an author, I want the highlight's padding and corner radius to come from the Installation's theme rather than from each saved selection, so that the whole site's highlights stay consistent.
15. As a future Installation owner, I want to change the highlight geometry through theme CSS variables, so that pages authored on another Installation adapt to my visual identity without a content migration.
16. As a maintainer, I want highlight geometry to have pill-shaped fallback defaults in the shared stylesheet, so that the legacy reference look works before a formal theme system exists.
17. As a maintainer, I want a highlight that wraps across lines to keep padding and rounding on every line, so that multi-line highlights do not look broken.
18. As a maintainer, I want a forced-colours fallback for highlighted text, so that the mark remains readable in high-contrast mode.
19. As a maintainer, I want the highlight mark to be registered in the same rich-text extension list used by the canvas and the public renderer, so that the two paths cannot resolve stored markup differently.
20. As a maintainer, I want the colour panel to remain one reusable component parameterised by target property, so that text colour and background colour cannot drift apart.
21. As an author, I want the colour popovers to open inside the canvas iframe, so that the toolbar panels appear at the right coordinates in the editor.
22. As an author, I want the highlight control and the text-colour control to work independently on the same or overlapping selections, so that I can combine colour and background.
23. As an author, I want existing stored text colour, links, bold, italic and underline markup to keep rendering unchanged, so that the new mark is purely additive.
24. As an author, I want the Typography panel to offer a Line height control, so that I can set or override line spacing without guessing where it lives.
25. As an author, I want choosing a font-size preset to automatically give the text a matching default line height, so that I do not have to set line height for every heading and paragraph.
26. As an author, I want the paired line height to use unitless ratios, so that it scales naturally with the font size at every Breakpoint.
27. As an author, I want the Line height control to show which default is in effect when I have not overridden it, so that I understand what the block is doing.
28. As an author, I want to override the line height with a unitless number, a length, a percentage or the `normal` keyword, so that both typical and precise typography remains possible.
29. As an author, I want resetting the line height to return to the font-size preset's paired default instead of leaving an empty value, so that the block returns to a good rhythm in one action.
30. As an author, I want an explicit line-height override to survive changing the font-size preset, so that my deliberate override is not silently erased.
31. As an author, I want Tailwind-style line-height presets in the override control as shortcuts, so that I can pick a recognised role such as tight or relaxed without memorising numbers.
32. As an author, I want selecting a line-height preset to write an explicit override, so that I clearly understand when I have left the paired default.
33. As an author, I want the 6XL font-size preset to be available alongside the existing scale, so that I can build the legacy display heading natively.
34. As an author, I want 6XL to carry a paired line height just like the other presets, so that the largest headings do not fall back to an accidental spacing.
35. As an author, I want the line-height cascade across Breakpoints to follow the existing typography ladder, so that responsive typography behaves consistently.
36. As an author, I want a Breakpoint that changes only the font size to use that size's paired line height unless a wider Breakpoint has an explicit override, so that responsive headings stay well spaced.
37. As an author, I want an explicit line-height override authored on a wider Breakpoint to keep cascading to narrower ones, so that behaviour matches how other responsive typography properties work.
38. As an author, I want a custom font size that does not exactly match a preset to leave line height unset unless I override it, so that the system never invents a pairing for an arbitrary value.
39. As a maintainer, I want the paired default to be computed at render from the exact preset value and unit in the document, so that changing a preset does not leave stale line-height values frozen in old pages.
40. As a maintainer, I want only explicit line-height overrides stored in the document, so that resetting a field truly represents "follow the paired default".
41. As a maintainer, I want the paired default and override to travel through the existing Style variable pipeline and stylesheet ladder, so that no new styling mechanism is introduced.
42. As a maintainer, I want the canvas and the published page to emit identical line-height variables for the same props, so that the editor preview does not lie about spacing.
43. As an author, I want line-height changes to be visible on Heading, Text and every other block that already exposes Typography, so that the control has one behaviour everywhere it appears.
44. As a maintainer, I want no database schema change and no content migration, so that this work stays inside the Puck and style layer.
45. As a maintainer, I want automated tests at the existing block render, rich text, typography panel and stylesheet seams, so that the feature is verified without introducing a new test harness.
46. As a maintainer, I want the inline-highlight and paired-line-height decisions recorded in an ADR and new vocabulary captured in the glossary, so that future authors understand why the look lives in the theme and the pairing lives in the renderer.

## Implementation Decisions

### Decoration on Heading and Text

- Heading and Text both expose the standard Decoration field, in the same position as other blocks: after Typography.
- Their block roots carry the decoration root class and the decoration Style variables from the shared renderer, alongside Layout, Size, Spacing and Typography variables.
- No new defaults are added for decoration, and existing documents render unchanged when no decoration is authored.
- Decoration applies to the whole block root; it is not the mechanism for highlighting a partial run of text.

### Inline highlight in the Content field

- Heading and Text's shared rich-text schema gains a semantic highlight mark rendered as a `<mark>` element. It stores the chosen background colour as an inline style, using a theme token reference for theme colours and the literal colour for palette/custom selections.
- The mark may carry an optional semantic highlight variant attribute. No variant selector is exposed in the interface now; the default installation style applies. The attribute exists so future theme-defined highlight styles can be added without changing existing stored documents.
- The stored document contains no padding or border-radius values. Geometry belongs to the theme stylesheet, driven by theme CSS variables with pill-shaped fallback defaults: horizontal padding, corner radius, cloned box decoration across line breaks and inherited text colour.
- A forced-colours media rule keeps highlighted text readable with system Mark/MarkText colours.
- The mark is part of the shared rich-text extension list consumed by both editor and public render configuration, so stored HTML resolves identically in canvas and page.
- Existing inline text colour continues to use its own handling; text colour and highlight can be combined on the same text without one clearing the other.

### Block toolbar controls

- The inline formatting toolbar gains a second colour control beside the existing text-colour control: text colour keeps a palette icon, the highlight uses a highlighter/marker icon.
- Both controls share one reusable colour panel component parameterised by the colour property it reads, writes and clears. The panel keeps the existing theme, palette, custom and reset options.
- Both panels continue to portal into the document that owns the editor, so they open in the right place inside the Puck canvas iframe.
- The colour panel shows the active value for its own property; clearing background colour removes only the highlight mark, leaving text colour, links and other marks intact.

### Typography line-height

- The Typography panel gains a Line height control next to the font-size control. It stores an explicit override in the existing line-height property; when no override exists it displays the paired default as its placeholder (for example `default (1.2)`) and offers the normal reset affordance.
- The control accepts a unitless number by default, plus length and percentage units and the `normal` keyword. It also offers named override presets: NONE = 1, TIGHT = 1.25, SNUG = 1.375, NORMAL = 1.5, RELAXED = 1.625, LOOSE = 2. Selecting a preset writes an explicit line-height override and does not replace the paired-default mechanism.
- Font-size presets gain 6XL = 3.75rem (60px). The full preset ladder pairs each exact preset with a Tailwind v4-style unitless line-height ratio: XS 1.333, SM 1.429, BASE 1.5, LG 1.556, XL 1.4, 2XL 1.333, 3XL 1.2, 4XL 1.111, 5XL 1, 6XL 1.
- Pairing happens at render time by exact match of the stored font-size value and unit against a preset. Equivalent values in another unit (for example `24px` instead of `1.5rem`) are treated as custom and get no paired default.
- Only an explicit override is stored. The paired default is derived, so changing a font-size preset updates the line height wherever no override exists, and the reset action returns to the new paired default.
- An explicit override persists when the font-size preset changes later.
- Across Breakpoints the line-height resolution order is: explicit override at the current Breakpoint, otherwise current Breakpoint's paired default, otherwise explicit override inherited from a wider Breakpoint, otherwise paired default inherited from a wider Breakpoint, otherwise unset (`normal`). This preserves the Tailwind-like behaviour where an authored leading override keeps cascading while a paired default follows the local font-size choice.
- The resolution is emitted as the existing responsive line-height Style variables and consumed by the existing typography stylesheet ladder; no new CSS mechanism is introduced.
- Because the derivation lives in the shared typography Style-variable renderer, every block exposing Typography gets the same behaviour, and canvas and public render stay in parity.
- A custom or unset font size with no override leaves line height unset, so the block inherits its normal line height as before.

### Compatibility and data

- No Prisma schema change, no stored-document migration and no public API change.
- Existing documents with no highlight, no decoration and no explicit line height render unchanged.
- The legacy Home reference is the hero mission phrase, which uses an accent background, rounded corners, light padding and bold text; the highlight mark provides the background while bold remains the existing bold formatting.
- New vocabulary (`Inline highlight`, paired line-height default) is recorded in the glossary, and an ADR records the separation between semantic stored highlight content and theme-resolved geometry plus the derived line-height default.

## Testing Decisions

A good test asserts externally observable behaviour: the markup a block emits at its root, the CSS custom properties it writes, the HTML that survives an editor round-trip and appears in the public render, the controls a user can operate in the properties panel or toolbar, and the stylesheet rules the styling contract relies on. Tests must not lock private helper call order or duplicate implementation logic.

Existing seams, preferred over new ones:

- **Block render seam**: Heading and Text render tests and the render-pipeline parity test verify Decoration field presence, root class and variables, line-height variables emitted for paired defaults and overrides, responsive cascade results, and identical canvas/public markup.
- **Rich text seam**: rich-text popover tests using a real Tiptap editor with the shared extensions verify applying, changing and removing a highlight, the two colour controls sharing one panel, portal placement, and round-trip serialization. Public rich-text rendering tests verify the stored highlight HTML renders on the published page with the same schema as the editor.
- **Typography view seam**: a properties-panel test in the style of the existing Size width field tests verifies the Line height control renders the effective value/placeholder, accepts numeric/unit/keyword input, offers the leading presets, and invokes reset/update with the right property.
- **Stylesheet seam**: tests that read the Puck base stylesheet rules verify the highlight mark consumes theme CSS variables with pill fallback values, carries multi-line decoration and forced-colours handling, and that the typography ladder expresses the agreed fallback order.

Prior art: existing Heading/Text block tests, rich-text popover and field tests, render-pipeline parity tests, Size width field tests, and the stylesheet-reading breakpoints/decoration-ladder tests.

## Out of Scope

- Per-selection padding, border-radius or other geometry controls on the inline highlight.
- A user-facing theme editor or installation settings screen for highlight tokens.
- A variant picker for multiple highlight styles; only the semantic attribute foundation is laid.
- Storing raw CSS in the database or adding a custom CSS field.
- Highlight styles inside the Tiptap editor for non-Puck contexts.
- Changing other blocks' Decoration or Typography layouts beyond exposing the shared line-height behaviour.
- Adding font-size presets beyond 6XL.
- Hover states or other new visual states.
- Removing the legacy Home component or editing legacy page content; recreating the legacy Home remains a manual authoring task.
- Migrating existing documents; the change is additive.

## Further Notes

- Today the project has no formal theme system or theme guide; the existing global/home stylesheets act as the implicit theme level. The highlight introduces theme CSS variables with fallback defaults so a future theme system can emit them without touching stored documents.
- The legacy highlight also has a margin utility that has no visual effect on an inline span, so the stored highlight only needs background colour, padding and rounding; bold is carried by the existing bold mark.
- Line-height unitless values were chosen over fixed rem values so responsive font-size changes keep proportional spacing, matching Tailwind v4 and Webflow's unitless recommendation.
- The front-end role of the paired default is to make the common case automatic for non-expert authors; the numeric control and named override presets remain available for deliberate deviation.
