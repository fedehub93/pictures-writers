# 0056 — Block quick controls are shortcuts over the shared style groups

**Status**: accepted

**Date**: 2026-12-28

**Related**: [0044](./0044-size-and-spacing-style-fields.md) (Size and Spacing over one box), [0045](./0045-block-starting-look-is-a-class-of-style-variables.md) (the starting-look class and variables), [0054](./0054-puck-visual-states-in-a-state-first-style-tree.md) (the state-first style tree and base-only Decoration).

## Context

The Separator block exposes only the shared Layout, Size and Spacing groups. An author who wants a different line colour, a quick alignment or a simpler spacing control has to open the generic groups and reason about CSS properties: Size width/height, Spacing margins and, for colour, a Decoration group that did not exist on the block. Elementor's divider offers a friendlier default through dedicated Content and Style tabs beside its generic Advanced tab. Its Content width and Advanced width can stay different because they target different boxes (the inner divider and the widget wrapper); in this editor the Separator has one box, and its shared groups already describe that box.

A second top-level prop for the Separator's friendly controls would therefore duplicate the same CSS values and force a hidden precedence between the quick surface and the shared groups. It would also mean reconciling two responsive ladders and two reset meanings.

## Decision

- The Separator keeps one `styles` prop. A block-specific **Separator** accordion is the first group inside that field and is open by default; the shared Layout, Size, Spacing and Decoration groups remain below as the generic surface, followed by Animation. No new `separator` prop or stored shape is introduced.
- The quick controls are aliases over the existing style values, not a second model: Width writes `size.width`, Weight writes `size.height`, Gap writes `marginTop` and `marginBottom` together, Color writes `decoration.backgroundColor` and Alignment writes the horizontal Spacing margins. Choosing an alignment at the current Breakpoint writes explicit values (Left `0px`, Center `auto`, Right left `auto` / right `0px`) so it can override a wider Breakpoint's alignment; resetting it clears those margins and lets inheritance resume. A Gap whose two margins differ shows a mixed state.
- The quick controls follow the selected Breakpoint and the usual cascade. Where nothing is authored they show the existing defaults (Width 100%, Weight 2px, Gap 0, Color the theme border, Alignment Left).
- Color is painted on the Separator's inner rule, which carries the Decoration variables. The generic Decoration group is exposed base-only without Hover, like Image, because its painted surface is not the Block root; without an authored colour the rule keeps the theme border.
- The centered text or icon and the non-solid line styles (dashed, dotted, double) are deferred. Content is not a style value and will get its own content field when it is designed; line styles need their own render model.

## Considered options

- **A separate `separator` prop beside `styles`.** Rejected: two stored values for one box, hidden precedence, duplicated responsive ladders, and a reset in either surface that could resurrect or hide a value authored in the other.
- **Only the shared Decoration group.** Rejected: it solves the colour but leaves the author reasoning about generic CSS groups for the block's common decisions, which is the friction the quick controls remove.
- **Hide the shared groups on the Separator.** Rejected: the generic groups stay the advanced surface for values outside the quick set (responsive display, max width, padding, border, radius, opacity) and keep the style model uniform across blocks.
- **Store alignment as `alignSelf` in Layout.** Rejected: `alignSelf` needs a flex or grid parent, while the block flow parent is common; horizontal `auto` margins work in both and match what authors already do by hand.

## Consequences

- Existing Separator documents need no migration: absent values keep today's look, and generic groups show the same values the quick controls edit.
- Reset and responsive behaviour must be tested through both surfaces, because they edit one stored value.
- Paint the inner rule with the Decoration variables and a theme-border default; the block root remains the sized and spaced box.
- `GLOSSARY.md` → "Quick control".
