# 01: Expand the Puck style data model

**What to build:** Puck can read both the current responsive style props and the new state-first `styles.base` shape, resolving them to the same visible styles. Existing pages and Site regions continue to render and edit without a visual change while later tickets move groups and stored documents to the canonical shape.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Existing documents using the current style props continue to render identically.
- [x] Documents using `styles.base` render the same authored style values.
- [x] Editor and public render paths resolve the two shapes consistently.
- [x] Tests cover both shapes without adding state authoring or changing the visible UI.
- [x] The legacy read path is explicitly temporary and can be removed after the document migration.

## Comments

- 2026-12-16 — Commit `e9d47c90` (`feat(puck): read styles.base alongside legacy style props`).
  Added the `PuckStyles` state-first type tree and shared `resolveStyleGroups` reader; every block render, the document root (public and page editor), the server render wrappers and the CSS ID duplicate check now resolve `styles.base` with a documented temporary fallback to the legacy top-level style props. No fields, state authoring or visible UI changed.
  Verification: `npm run lint` (0 errors, existing warnings only), `npm run typecheck` (passed), `npm run test:run` (342 files, 3166 tests passed). No browser probe was needed for this read-only data-shape change.
