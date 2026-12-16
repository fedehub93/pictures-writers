# 07: Author Hover styles for Typography

**What to build:** Authors can set and preview Hover overrides for eligible Typography properties using the same state model as Decoration. Typography Hover works consistently across supported blocks and the public render.

**Blocked by:** 06: Author Hover styles for Decoration.

**Status:** ready-for-agent

- [ ] Eligible Typography groups expose Normal and Hover controls using existing properties.
- [ ] Hover stores sparse, responsive overrides and falls back to the base Typography value when unset.
- [ ] The group-local duration slider appears only in Hover and affects only supported animatable Typography properties.
- [ ] The selected block root previews Typography Hover in the canvas without persisting preview state.
- [ ] Public output applies the real CSS hover state and preserves normal Typography when no override exists.
- [ ] The shared typed state model remains limited to Hover in the UI and does not expose arbitrary selectors.
- [ ] Tests cover editor/public parity, responsive fallback and preservation of Button Variant defaults.
