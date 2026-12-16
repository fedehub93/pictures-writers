# 03: Move Layout, Size and Spacing into the style base

**What to build:** Authors continue editing Layout, Size and Spacing as before, while those authored values use the canonical style base. The document root and blocks keep their current responsive behavior and published appearance.

**Blocked by:** 01: Expand the Puck style data model.

**Status:** done

- [x] Shared Layout, Size and Spacing fields read and write `styles.base`.
- [x] The document root and blocks that expose these groups keep their current editor controls.
- [x] Responsive values still cascade through the existing desktop, tablet and mobile breakpoints.
- [x] Representative editor and public render cases produce the same output as before the shape change.
- [x] No Hover authoring UI or new style properties are introduced in this ticket.

## Comments

- 2026-12-16 — Commit `19a14a4f` (`feat(puck): move layout, size and spacing fields to styles.base`).
  Added `createStylesField` in `src/puck/fields/styles/index.tsx` and group-field variants for Layout, Size and Spacing; every block and document root now exposes the single `styles` field with Layout, Size, Spacing and its optional Typography and Decoration groups in canonical order. Each group keeps its existing accordion, responsive breakpoint controls and variant (display-only leaf, full container, root without CSS ID or `None`, Button base width), and the temporary legacy top-level read fallback remains until ticket 04 migrates stored documents. Existing public/editor render parity tests continue to prove unchanged output; field tests now cover desktop, tablet and mobile writes under `styles.base`, legacy reads, root controls and Button base width. Also added an ADR-0044 revision note linking the stored-shape change to ADR-0054.
  Verification: `npm run lint` (0 errors, 244 existing warnings), `npm run typecheck` (passed), `npm run test:run` (343 files, 3184 tests passed), `npm run build:agent` (passed), `npm run check:doc-citations` (108 docs, 0 broken). No browser probe was needed because no runtime visual state UI changed.
