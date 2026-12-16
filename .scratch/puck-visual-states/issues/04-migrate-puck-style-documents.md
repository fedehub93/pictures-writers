# 04: Migrate every stored Puck document to the style base

**What to build:** Existing Pages and Site regions, including historical versions, are converted to the canonical style shape without changing their content or appearance. Operators can inspect the transformation before writing and safely retry it.

**Blocked by:**
- 02: Move Decoration and Typography into the style base.
- 03: Move Layout, Size and Spacing into the style base.

**Status:** ready-for-agent

- [ ] A dry run reports the stored versions that would change and writes nothing.
- [ ] The migration covers every Page and Site region version, including document roots, nested blocks, slots and zones.
- [ ] Unrelated content and component props are preserved.
- [ ] Malformed or unrecognized style data is reported rather than silently discarded.
- [ ] A second run is a no-op.
- [ ] After direct database writes, the deployment procedure clears or revalidates cached Puck output so rendering does not retain pre-migration data.
- [ ] Tests verify the pure transformation and the document runner with mocked persistence.
