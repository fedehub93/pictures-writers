# Puck visual states live in a state-first style tree

**Status**: accepted; refines [ADR-0043](./0043-button-variant-is-data-not-a-class.md) on authorable states and [ADR-0045](./0045-block-starting-look-is-a-class-of-style-variables.md) on how a Button Variant supplies its starting look.

Puck styles need an authorable state model, not another Button-specific hover rule. Store all authored block style props under `styles.base` and sparse, typed state overrides under `styles.states`, with each state's eligible style groups holding their responsive values and group-local transition duration. Component defaults and Variant Style variables remain defaults beneath authored values. This makes the state axis explicit while keeping content and behavior props separate.

## Decision

- The editor exposes **Normal / Hover** inside eligible style groups. The first state-capable groups are the existing visual groups, initially Decoration and Typography; Layout, Size and Spacing remain base-only. State controls apply to the selected block root, not arbitrary descendants or CSS selectors.
- A state stores only authored overrides. A missing Hover value falls back to the base value; responsive values continue to cascade down the existing desktop → tablet → mobile ladder. The state remains the outer axis and Breakpoint the inner axis, preserving ADR-0043's Style variable naming contract.
- Each eligible group has one Hover transition-duration slider at its bottom, shown only while editing Hover. It is not responsive or per-property; the CSS layer limits transitions to supported properties and respects `prefers-reduced-motion`. The default duration is 200 ms.
- The canvas can force a temporary preview of the selected block's active authoring state. This editor session state is not stored in `puckData`; published output responds to the real CSS pseudo-class.
- The state model uses known, typed CSS visual states, initially Hover. It may add states such as `focus-visible` and `active` later, only where the block and style group support them. The visual editor does not accept arbitrary pseudo-selectors. Component-specific states such as a selected tab remain component behavior, not generic block visual states.
- The Button's current CSS hover rule is a temporary workaround and is replaced by the shared state pipeline. The Button Variant continues to supply a default Hover look through Style variables in its class; an authored state override wins. Other blocks do not acquire a default Hover merely because the engine supports states.

## Data migration

The current authored responsive style props move under `styles.base`; authored state overrides are added under `styles.states`. Convert every Puck document version for both Pages and Site regions, including historical versions, with a one-time idempotent transform. Do not retain a permanent dual-format reader. This changes JSON document data, not the Prisma schema.

## Considered options

- **Add a separate state sidecar beside the existing style props.** Rejected: it avoids migration now but leaves base styles and state styles in separate models and complicates the shared renderer.
- **Nest base and states independently inside each style-group prop.** Rejected: it duplicates state and transition structure across groups instead of giving the renderer one consistent state-first axis.
- **Accept arbitrary CSS pseudo-selectors in the visual UI.** Rejected: selector validation, applicability, preview and support become unbounded. Known CSS states cover the current need while leaving room to add supported states deliberately.
- **Keep the Button's special CSS hover rule.** Rejected: it would leave two state mechanisms; the Variant default belongs in the shared pipeline.

## Consequences

- Block props, shared style fields and both canvas/public rendering paths must adopt the new style tree. The migration must preserve content and every stored document version.
- The generic engine is not a promise that every block or field supports every state. Capability remains explicit at the style-group/block boundary.
- The model supports future states without changing the document shape, but each new state still needs its selector, rendering, preview and test coverage.
- Elementor documents state selection and familiar style controls ([Element states](https://elementor.com/help/element-states)); Webflow documents inherited state styles ([States](https://help.webflow.com/hc/en-us/articles/33961301727251-States)); Bricks stores responsive pseudo-class variants in its settings model ([Data model](https://academy.bricksbuilder.io/developer/schema)). These are evidence for the state-plus-breakpoint model, not a requirement to copy their full selector surfaces.
