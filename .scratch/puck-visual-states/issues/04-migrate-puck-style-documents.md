# 04: Migrate every stored Puck document to the style base

**What to build:** Existing Pages and Site regions, including historical versions, are converted to the canonical style shape without changing their content or appearance. Operators can inspect the transformation before writing and safely retry it.

**Blocked by:**
- 02: Move Decoration and Typography into the style base.
- 03: Move Layout, Size and Spacing into the style base.

**Status:** done

- [x] A dry run reports the stored versions that would change and writes nothing.
- [x] The migration covers every Page and Site region version, including document roots, nested blocks, slots and zones.
- [x] Unrelated content and component props are preserved.
- [x] Malformed or unrecognized style data is reported rather than silently discarded.
- [x] A second run is a no-op.
- [x] After direct database writes, the deployment procedure clears or revalidates cached Puck output so rendering does not retain pre-migration data.
- [x] Tests verify the pure transformation and the document runner with mocked persistence.

## Comments

- 2026-12-16 — Commit `86fc695f` (`feat(puck): migrate stored Puck documents to the style base`).
  Added the pure `migrateStyleBase` transform in `src/puck/migrations/migrate-style-base.ts` and the `server-only` runner `migrateStyleBaseDocuments` over every `PageVersion` and `SiteRegionVersion` (drafts, live and history), plus the dry-runnable CLI `scripts/migrate-puck-style-base.ts` exposed as `puck:migrate-style-base` and `puck:migrate-style-base:dry-run`. It moves top-level `layout`, `size`, `spacing`, `typography` and `decoration` props on the document root and every block (including nested slots and zones) into `styles.base`, preserving unrelated props, existing `styles.base` groups (which win), `styles.states`, and unknown keys. Malformed legacy values, malformed containers, unrecognized keys/groups/states, and malformed state overrides are preserved and reported as warnings instead of being discarded; a second run reports no changes. The operations runbook (`docs/self-hosting/08-operations-runbook.md` §2.6) documents the dry-run/apply order and requires a container restart after the direct database writes to clear ISR and `unstable_cache` output.
  Verification: `npm run lint` (0 errors, 244 existing warnings), `npm run typecheck` (passed), `npm run test:run` (345 files, 3203 tests passed), `npm run check:doc-citations` (108 docs, 0 broken). No browser probe was needed because the change is a data migration with no runtime UI/rendering change; no development database was touched.
