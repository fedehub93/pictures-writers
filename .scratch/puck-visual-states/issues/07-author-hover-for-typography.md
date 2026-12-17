# 07: Author Hover styles for Typography

**What to build:** Authors can set and preview Hover overrides for eligible Typography properties using the same state model as Decoration. Typography Hover works consistently across supported blocks and the public render.

**Blocked by:** 06: Author Hover styles for Decoration.

**Status:** done

- [x] Eligible Typography groups expose Normal and Hover controls using existing properties.
- [x] Hover stores sparse, responsive overrides and falls back to the base Typography value when unset.
- [x] The group-local duration slider appears only in Hover and affects only supported animatable Typography properties.
- [x] The selected block root previews Typography Hover in the canvas without persisting preview state.
- [x] Public output applies the real CSS hover state and preserves normal Typography when no override exists.
- [x] The shared typed state model remains limited to Hover in the UI and does not expose arbitrary selectors.
- [x] Tests cover editor/public parity, responsive fallback and preservation of Button Variant defaults.

## Comments

- 2026-12-16 — Commit `ff5d915b` (`feat(puck): author hover styles for typography`).
  Applied the shared state-authoring field (`createStyleStateGroupField`) to the shared Typography group used by every Typography block, with Normal/Hover controls reusing the existing Typography properties. Hover writes sparse responsive overrides under `styles.states.hover.typography.values`, cascades wider Hover values at narrower breakpoints, falls back to the base Typography value when unset, prunes empty breakpoints/states on reset, and keeps one group-local `transitionDuration` in seconds (default 0.2s, slider 0–2s) visible only in Hover. An unset Hover line height falls back to the base line height even when Hover changes only a font-size preset; an explicit Hover line height is still emitted. Added `getTypographyStateVars` and `resolveTypographyStateStyle`, emitting sparse `--<prop>-h-<breakpoint>` Style variables (plus `--typo-transition-duration`) in Text, Heading, Container, Button, Brand, Copyright, Icon, LinkList, LatestPosts and Reviews renders, while preserving Button Variant base defaults beneath authored hover values. Added `.puck-typo` hover rules with the published pseudo-class and editor preview marker, local state-variable reset, state-first responsive fallback ladder, animations limited to font-size, font-weight, line-height, letter-spacing and color, a combined `.puck-deco.puck-typo` transition rule that assigns each property its own group duration, and `prefers-reduced-motion` disablement. Updated `docs/puck-canvas.md` and the agent probe fixture; added field and render/stylesheet tests covering sparse overrides, responsive fallback, editor/public parity, all Typography blocks, group-local duration and Button Variant defaults.
  Verification: `npm run lint` (0 errors, 253 existing warnings), `npm run typecheck` (passed), `npm run check:doc-citations` (108 docs, 0 broken), `npm run test:run` (351 files, 3251 tests passed), `npm run build:agent` (passed). Browser probes against the agent database only: in the Puck iframe, selecting Typography Hover marked `#probe-hover` with `data-puck-state="hover"`, computed color changed from `rgb(0, 0, 255)` to `rgb(255, 0, 255)` and font size from `16px` to `20px` (decoration background also previewed `rgb(0, 255, 0)`), with transition durations `11 × 0.5s` then `5 × 0.4s`; selecting Normal removed the marker and restored the base values, with zero page errors. On the public render (`/draft/probe/`), the root had no marker, showed base color `rgb(0, 0, 255)`, size `16px` and background `rgb(255, 0, 0)` at rest, then `rgb(255, 0, 255)`, `20px` and `rgb(0, 255, 0)` while hovered, with the same per-property transition durations and zero page errors.
