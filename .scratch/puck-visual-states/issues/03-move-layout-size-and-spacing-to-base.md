# 03: Move Layout, Size and Spacing into the style base

**What to build:** Authors continue editing Layout, Size and Spacing as before, while those authored values use the canonical style base. The document root and blocks keep their current responsive behavior and published appearance.

**Blocked by:** 01: Expand the Puck style data model.

**Status:** ready-for-agent

- [ ] Shared Layout, Size and Spacing fields read and write `styles.base`.
- [ ] The document root and blocks that expose these groups keep their current editor controls.
- [ ] Responsive values still cascade through the existing desktop, tablet and mobile breakpoints.
- [ ] Representative editor and public render cases produce the same output as before the shape change.
- [ ] No Hover authoring UI or new style properties are introduced in this ticket.
