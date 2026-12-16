# 06: Author Hover styles for Decoration

**What to build:** Authors can set and preview Hover overrides for eligible Decoration properties on supported blocks. The same saved values drive the editor canvas and public output, and the Button's default Variant Hover remains available underneath authored overrides.

**Blocked by:** 05: Contract Puck rendering to the canonical style shape.

**Status:** done

- [x] Eligible Decoration groups expose Normal and Hover controls using existing properties.
- [x] Hover stores sparse, responsive overrides and falls back to the base Decoration value when unset.
- [x] The selected block root previews Hover in the canvas using editor-only state that is not saved in the Puck document.
- [x] Published output applies the real CSS hover state and retains normal appearance when no override exists.
- [x] The Button Variant supplies its default Hover through the shared state pipeline, and an authored override wins.
- [x] A group-local duration slider appears only in Hover, uses seconds, defaults to 0.2 seconds and is limited to 0–2 seconds.
- [x] Transition behavior respects `prefers-reduced-motion` and only affects supported animatable Decoration properties.
- [x] A real browser probe verifies Hover behavior in the Puck iframe and the public render.

## Comments

- 2026-12-16 — Commit `3691a601` (`feat(puck): author hover styles for decoration`).
  Added the shared state-authoring field adapter (`createStyleStateGroupField`) and applied it to every eligible Decoration group, with Normal/Hover controls reusing the existing Decoration properties. Hover writes sparse responsive overrides under `styles.states.hover.decoration.values`, falls back to wider Hover values then the base Decoration value, prunes empty breakpoints/states on reset, and keeps one group-local `transitionDuration` in seconds (default 0.2s, slider 0–2s) visible only in Hover. Roots and Image keep base-only Decoration groups because they do not paint Decoration on the block root. Added the editor session preview store and `StyleStatePreviewGate`, applied through `gateEditorConfig`, which marks the selected block root with editor-only `data-puck-state="hover"` without writing the Puck document; `docs/puck-canvas.md` records the contract. Added `resolveDecorationStateStyle` and emitted sparse `--<prop>-h-<breakpoint>` variables (plus `--deco-transition-duration`) in every eligible block render. Replaced the Button-specific hover CSS with shared `.puck-deco` hover rules whose nested fallback ladder resolves state variables ahead of base variables, excludes canvas roots and target-less Button text fallbacks from the published pseudo-class, resets state variables locally against inheritance, transitions only animatable Decoration properties, and disables transitions under `prefers-reduced-motion`. Button Variant classes now supply their default Hover through `--bgc-h-d` (primary/secondary derive from the base background; outline/ghost use `--accent`) so authored Hover variables win inline. Added the browser probe `hover` action and a seeded `#probe-hover` fixture.
  Verification: `npm run lint` (0 errors, 253 warnings: 244 existing + 9 in the new style-state preview/test files), `npm run typecheck` (passed), `npm run check:doc-citations` (108 docs, 0 broken), `npm run test:run` (349 files, 3225 tests passed), `npm run build:agent` (passed). Browser probes against the agent database only: in the Puck iframe, selecting Hover marked `#probe-hover` with `data-puck-state="hover"`, computed background changed from `rgb(255, 0, 0)` to `rgb(0, 255, 0)` with `0.5s` transition, and selecting Normal removed the marker and restored `rgb(255, 0, 0)` with zero page errors; on the public render (`/draft/probe/`), the root had no marker, computed background was `rgb(255, 0, 0)` at rest, `rgb(0, 255, 0)` while hovered with `0.5s` transition, and `rgb(255, 0, 0)` after the pointer left.
