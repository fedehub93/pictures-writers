# 05: Contract Puck rendering to the canonical style shape

**What to build:** After every stored document has been migrated, Puck reads only `styles.base` for authored base styles. The application no longer carries a permanent compatibility path for the previous shape.

**Blocked by:** 04: Migrate every stored Puck document to the style base.

**Status:** done

- [x] Public rendering and the editor use the canonical style shape exclusively.
- [x] The temporary legacy reader from the expand phase is removed.
- [x] A guard or test identifies any remaining legacy style props in document fixtures.
- [x] All migrated Pages and Site regions retain their previous appearance.
- [x] The migration remains a separate operator-run document transform, not a Prisma schema migration or build-time data write.

## Comments

- 2026-12-16 — Commit `b4cc0a2a` (`feat(puck): read only the canonical styles.base shape`).
  Removed the temporary legacy style reader (`LegacyStyleProps`, the fallback in `resolveStyleGroups`, the style-field adapter and duplicate CSS ID check, and the legacy fields from every block/root/server type and render). Public rendering, the editor canvas, the document root and the CSS ID duplicate check now resolve `styles.base` exclusively. Component defaults that used top-level style groups moved under `styles.base`, with render fallbacks for partial canonical documents so appearance is retained. Added `style-fixtures-contract.test.ts`, an AST guard over `src` and `scripts` document fixtures that rejects top-level legacy style props outside the style-base migration tests and the tests that assert legacy keys are ignored. Updated the Puck document fixtures and the operations runbook migration ordering. The migration stays a separate operator-run transform (`migrateStyleBase` / `migrateStyleBaseDocuments`); no Prisma schema, request path or build-time data write changed.
  Verification: `npm run lint` (0 errors, 244 existing warnings), `npm run typecheck` (passed), `npm run check:doc-citations` (108 docs, 0 broken), `npm run test:run` (346 files, 3205 tests passed), `npm run build:agent` (passed). No browser probe was needed because the change is a data-shape contract with no visible editor UI change.
