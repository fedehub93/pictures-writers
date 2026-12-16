# 02: Move Decoration and Typography into the style base

**What to build:** Authors continue editing Decoration and Typography as before, while their values are now saved under the canonical style base. Existing pages and Site regions retain the same appearance, including Button Variant defaults.

**Blocked by:** 01: Expand the Puck style data model.

**Status:** done

- [x] Shared Decoration and Typography fields read and write `styles.base`.
- [x] Blocks and document roots that expose these groups keep their current editor controls.
- [x] Button Variant and component defaults remain beneath authored values.
- [x] Representative editor and public render cases produce the same output as before the shape change.
- [x] No Hover authoring UI or new style properties are introduced in this ticket.

## Comments

- 2026-12-16 — Commit `6d65d808` (`feat(puck): move decoration and typography fields to styles.base`).
  Added the shared `styles` field adapter (`src/puck/utils/style-base-field.tsx`) and `TypographyDecorationField`; the existing Decoration and Typography accordions keep their controls and now read/write `styles.base`, preserving sibling base groups and state overrides. Every block and the document roots expose the single `styles` field instead of top-level `typography`/`decoration` keys, with a documented temporary legacy read fallback for documents awaiting the ticket 04 migration. Tests cover field reads/writes, legacy fallback, config exposure, component-default precedence and Button Variant defaults.
  Verification: `npm run lint` (0 errors, 244 existing warnings), `npm run typecheck` (passed), `npm run test:run` (343 files, 3176 tests passed), `npm run build:agent` (passed), `npm run check:doc-citations` (0 broken citations). No browser probe was needed because no runtime visual state UI changed.
