# 01: Expand the Puck style data model

**What to build:** Puck can read both the current responsive style props and the new state-first `styles.base` shape, resolving them to the same visible styles. Existing pages and Site regions continue to render and edit without a visual change while later tickets move groups and stored documents to the canonical shape.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Existing documents using the current style props continue to render identically.
- [ ] Documents using `styles.base` render the same authored style values.
- [ ] Editor and public render paths resolve the two shapes consistently.
- [ ] Tests cover both shapes without adding state authoring or changing the visible UI.
- [ ] The legacy read path is explicitly temporary and can be removed after the document migration.
