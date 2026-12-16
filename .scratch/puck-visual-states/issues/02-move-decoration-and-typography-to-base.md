# 02: Move Decoration and Typography into the style base

**What to build:** Authors continue editing Decoration and Typography as before, while their values are now saved under the canonical style base. Existing pages and Site regions retain the same appearance, including Button Variant defaults.

**Blocked by:** 01: Expand the Puck style data model.

**Status:** ready-for-agent

- [ ] Shared Decoration and Typography fields read and write `styles.base`.
- [ ] Blocks and document roots that expose these groups keep their current editor controls.
- [ ] Button Variant and component defaults remain beneath authored values.
- [ ] Representative editor and public render cases produce the same output as before the shape change.
- [ ] No Hover authoring UI or new style properties are introduced in this ticket.
