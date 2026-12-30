# 01: Text transform in the shared Typography group

**What to build:** An editor selecting any block that exposes the shared Typography group gains a **Text transform** control offering None, UPPERCASE, lowercase and capitalize. The value is stored in the canonical style tree like every other typography property — per Breakpoint and per state (base and Hover) — is emitted as a Style variable on the block root, and is read by the stylesheet's typography ladder so it cascades desktop → tablet → mobile and inherits from an ancestor block until a block authors its own. The stored text is never changed: the transform is presentational and transforms resolved dynamic tokens in place at render. The control writes to the same canonical field all other typography controls use, so existing documents and stored content need no migration.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The Typography panel shows a Text transform control (None, UPPERCASE, lowercase, capitalize) with the shared property header and reset affordance; choosing a value writes it into the block's base typography at the current Breakpoint, choosing None or reset removes it, and the same works under the Hover state.
- [ ] The value is emitted as a responsive typography Style variable on the block root for the base state and as the state-infixed variable for Hover; nothing is emitted when nothing is authored, and the canvas and public markup stay identical.
- [ ] The stylesheet typography ladder sets `text-transform` from the variables in the base rule, the tablet and mobile media queries and the hover rules, with the same fallback chains as the other typography properties, and the transition list is left untouched because `text-transform` is not animated.
- [ ] An unauthored Text transform inherits from an ancestor block (for example a Container set to uppercase reaches a child text block that authors no transform of its own), matching how the inherited typography values behave.
- [ ] Every block that exposes the shared Typography group gains the control automatically (Heading, Text, Button, Container, collection blocks and region text blocks); blocks without Typography are unchanged; no inline Tiptap mark or toolbar button is added.
- [ ] Tests at the existing style-field panel seam, the stylesheet ladder seam and the render-pipeline seam cover write/reset at Breakpoint and state, variable emission, the stylesheet rules and inheritance; existing typography tests stay green.
- [ ] The glossary defines the Text transform term and captures that it is a presentational transform over the stored text.
