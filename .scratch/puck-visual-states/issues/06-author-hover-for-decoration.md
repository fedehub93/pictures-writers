# 06: Author Hover styles for Decoration

**What to build:** Authors can set and preview Hover overrides for eligible Decoration properties on supported blocks. The same saved values drive the editor canvas and public output, and the Button's default Variant Hover remains available underneath authored overrides.

**Blocked by:** 05: Contract Puck rendering to the canonical style shape.

**Status:** ready-for-agent

- [ ] Eligible Decoration groups expose Normal and Hover controls using existing properties.
- [ ] Hover stores sparse, responsive overrides and falls back to the base Decoration value when unset.
- [ ] The selected block root previews Hover in the canvas using editor-only state that is not saved in the Puck document.
- [ ] Published output applies the real CSS hover state and retains normal appearance when no override exists.
- [ ] The Button Variant supplies its default Hover through the shared state pipeline, and an authored override wins.
- [ ] A group-local duration slider appears only in Hover, uses seconds, defaults to 0.2 seconds and is limited to 0–2 seconds.
- [ ] Transition behavior respects `prefers-reduced-motion` and only affects supported animatable Decoration properties.
- [ ] A real browser probe verifies Hover behavior in the Puck iframe and the public render.
