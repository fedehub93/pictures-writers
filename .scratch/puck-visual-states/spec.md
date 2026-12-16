---
Status: ready-for-agent
Type: spec
---

# Authorable visual states for Puck styles

## Problem Statement

Puck authors can set responsive styles for a block's normal appearance, but cannot generally author how it looks when a visitor hovers it. The Button currently has a special CSS hover rule as a temporary workaround; an author cannot edit that rule in the properties panel, and other blocks have no shared authoring model.

The current responsive style props are also stored separately from any state model. Adding more ad hoc hover rules would make future states, responsive overrides, editor preview and saved data harder to keep consistent.

## Solution

Give Puck styles an explicit base-and-states model. Authors edit Normal and Hover inside each eligible visual style group, using its existing controls. The canvas previews the selected block's active authoring state without persisting preview state; published pages apply the authored styles through the corresponding CSS pseudo-state.

Start with Hover and existing eligible properties. Keep the structure extensible to known CSS visual states, but do not expose arbitrary selectors or build UI for future states yet.

## User Stories

1. As a backoffice editor, I want to set a block's normal appearance, so that its default style remains clear and familiar.
2. As a backoffice editor, I want to choose Normal or Hover inside an eligible style group, so that I know which appearance I am editing.
3. As a backoffice editor, I want to use the group's existing controls while editing Hover, so that I do not have to learn a second way to style the block.
4. As a backoffice editor, I want to change an eligible block's background on Hover, so that interactive elements give visitors visual feedback.
5. As a backoffice editor, I want to change eligible typography and decoration values on Hover, so that the feedback can match the design of the block.
6. As a backoffice editor, I want to edit Hover in one group without changing the state selected in another group, so that each group remains independently understandable.
7. As a backoffice editor, I want an unset Hover property to use its normal value, so that I only need to author the differences.
8. As a backoffice editor, I want an unset Hover value at a narrower breakpoint to inherit the wider Hover value, so that responsive states follow the existing breakpoint ladder.
9. As a backoffice editor, I want Hover to fall back to the normal value when no Hover override exists for a property, so that an incomplete state never removes the base appearance.
10. As a backoffice editor, I want to reset an authored Hover value, so that the property's inherited normal or variant value returns.
11. As a backoffice editor, I want to set Hover values at the breakpoints already supported by the style group, so that state styling can respond to viewport width.
12. As a backoffice editor, I want a transition-duration slider at the bottom of an eligible group's Hover controls, so that changes can feel gradual without a separate animation editor.
13. As a backoffice editor, I want the duration control to use seconds, default to 0.2 seconds and be limited to a simple 0–2-second range, so that it is easy to understand and hard to over-configure.
14. As a backoffice editor, I want one duration per eligible group rather than per property or breakpoint, so that the transition UI stays compact.
15. As a backoffice editor, I want selecting Hover to preview that state on the selected block in the canvas, so that I can see the result while editing its properties.
16. As a backoffice editor, I want the canvas preview state to remain temporary, so that selecting Hover does not accidentally save a runtime state into the document.
17. As a site visitor, I want published blocks to respond to the real CSS hover state, so that authoring preview and public behavior use the same style values.
18. As a backoffice editor, I want the Button's existing variant-based Hover appearance to remain available by default, so that a newly inserted Button is a complete call to action.
19. As a backoffice editor, I want my authored Button Hover values to override the variant's defaults, so that a preset is a starting point rather than a lock.
20. As a backoffice editor, I want other blocks that expose eligible shared style groups to use the same state model, so that authorable Hover is not a Button-only feature.
21. As a backoffice editor, I want state styles to apply to the selected block root, so that the target matches the element I select, move and style in Puck.
22. As a backoffice editor, I want the initial interface to omit unsupported groups and arbitrary selectors, so that the state controls remain predictable.
23. As a site visitor who prefers reduced motion, I want the transition behavior to respect that preference, so that hover feedback does not introduce unwanted movement or animation.
24. As an editor working with existing Pages or Site regions, I want their saved content and historical versions preserved during the data-shape change, so that the migration does not require rebuilding my pages.
25. As an operator, I want to run the document migration in dry-run mode and see which versions will change, so that I can inspect the transformation before writing data.
26. As an operator, I want the migration to be safe to run again, so that a retry does not duplicate or damage the converted styles.
27. As an operator, I want the migration to cover every Page and Site region version, including history, so that restoring an older version does not reintroduce the old data shape.
28. As a future editor, I want the data model to accommodate additional known visual states without a new document migration, so that states such as keyboard focus can be added deliberately later.

## Implementation Decisions

- Separate authored style props from content and behavior props. Store all authored style groups under a state-first `styles` object with `base` values and sparse `states` overrides. Keep the Button's `variant` choice as its own component prop.
- Keep the state axis outside the responsive breakpoint values: a state contains eligible style groups, and each group's values use the existing responsive breakpoint model. Resolve a missing state override from the normal value, while preserving desktop-to-tablet-to-mobile inheritance.
- Expose Normal/Hover controls inside eligible style groups. Initially, use existing Decoration and Typography groups and their existing properties; do not add shadow, transform, layout, size or spacing controls as part of this feature.
- Make state eligibility explicit at the shared style-group/block boundary. The behavior is reusable across blocks, but a group or block may opt out when Hover has no meaningful use.
- Apply state styling to the block root only. Do not add child-part targeting or arbitrary CSS selector authoring in this release.
- Define a typed registry of supported CSS visual states, with Hover as the only authored state in this release. Future states such as `focus-visible` and `active` may be added when their applicability and behavior are specified. Component states such as a selected tab are not generic block visual states.
- The Hover panel shows one shadcn Slider per eligible group, after a separator. It controls a non-responsive group duration, defaults to 0.2 seconds and has a 0–2-second range. The CSS transition applies only to supported animatable properties in that group and respects `prefers-reduced-motion`.
- The editor previews the selected state through temporary editor/session state on the selected block root. That marker is not part of saved Puck data. The published output uses the real CSS pseudo-state.
- Replace the Button-specific temporary hover rule with the shared state pipeline. Button Variants continue to supply default Hover Style variables for every Installation; authored Hover values take precedence. Other blocks do not acquire a default Hover merely because the shared engine exists.
- Move existing authored style props into `styles.base` with a one-time migration. Preserve component defaults and Variant Style variables as defaults below authored values.
- Migrate every stored Puck version for Pages and Site regions, including roots, nested blocks, slots and zones. The migration is idempotent and reports a dry run. Do not keep a permanent old-format reader; no Prisma schema change is required.
- Because direct document writes do not trigger route revalidation, the migration runbook must include cache invalidation or an application restart before the converted data is treated as fully live.

## Testing Decisions

- Tests should assert observable editor and rendering behavior, not private helper implementation. A passing test must show that an authored Hover value appears only in Hover, that unset values inherit correctly, and that editor and public render paths consume the same saved styles.
- Test the shared style-field interaction: selecting Normal/Hover edits the corresponding state, the per-group slider appears only in Hover, and changing the slider updates only that group's duration.
- Test representative Puck blocks through the shared editor/public render configurations. Assert base values, state overrides, Button Variant defaults and precedence, breakpoint fallback, and unchanged normal appearance when no Hover override exists.
- Use a real browser probe through the Puck canvas iframe to verify that the selected block preview responds correctly and is not written into the saved document. The existing probe may need a hover action; run it only against the dedicated agent database.
- Test the pure document transformation with Puck-shaped fixtures covering the editor root, blocks, nested slots and zones. Verify preservation of unrelated content, conversion of all existing style groups, and idempotence.
- Test the document migration runner with mocked Page and Site region persistence. Cover all stored versions, dry-run writes nothing, changed/unchanged/skipped/failed reporting, and a second run with no changes. Do not use the development database for migration tests.
- Prior art includes the Puck render-pipeline and Button-hover tests, shared root-style-field tests, and the Size/Spacing pure and document migration tests. The browser probe is the established seam for behavior that depends on the real canvas iframe.

## Out of Scope

- Authoring Focus, Focus-visible, Active/Pressed, Disabled, Selected, Visited or other states in the first release.
- Arbitrary pseudo-class strings, custom selectors, pseudo-elements or styling child parts inside a block.
- New visual properties such as box shadow, transform, translate, scale or rotation.
- Hover-specific Layout, Size, Spacing, content, visibility or behavior changes.
- Per-property or responsive transition settings, animation timelines, easing controls or JavaScript interactions.
- A default Hover for every block. Only the Button Variant supplies a default Hover in this release.
- A Prisma schema change or long-term support for both the old and new Puck document shapes.

## Further Notes

- The decision is recorded in ADR-0054, which refines ADR-0043 and ADR-0045. The Glossary defines **State** as a visual condition, distinct from editor mode and component behavior.
- The editor canvas and public output must continue to share the same block-root styling contract.
- The Button's existing Hover CSS is a temporary workaround, not a second state system to preserve. Its user-visible Variant default remains, but is carried by the shared state pipeline.
