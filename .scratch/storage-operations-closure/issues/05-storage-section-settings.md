# 05: Storage section in Settings

**What to build:** The general Settings page shows the storage state: the active driver read-only, the local root, the quota, the public-origin reserve and a pointer to the audit. No control offers a driver choice, because only one driver exists. The orphaned self-saving selector is deleted.

**Blocked by:** 04

**Status:** done

- [x] The page shows the active driver and the local root as values, with no selector and no save action for them.
- [x] Quota and reserve keep their current validation and save path, in the same section.
- [x] The section names the audit command and states when to run it.
- [x] No component offers a driver choice; the orphan selector is gone from the repository.
- [x] The settings contract still refuses a driver the product no longer offers.
- [x] A render test covers the section with the stored driver.

## Comments

**2026-12-02** — Closed by `876fe266`.

The general Settings page is now a server page (`main/page.tsx`) that reads the local root from the
environment and renders a client form (`main/_components/main-settings-form.tsx`). The form gains a
Storage section: `Active driver` and `Local root` as plain values, then the existing quota and
public-origin reserve fields with their validation and the same `PATCH /api/settings` save path, then
a "Library check" callout naming `npm run media:audit` and saying to run it after any storage change
(a restore, a re-home or a move of the local root).

The driver is resolved in the client form from the stored setting through a new client-safe
`storageDriverNameFromSetting` in `src/modules/media/lib/storage-driver.ts`, replacing the server-only
duplicate; `getActiveStorageDriverName` and `getStorageDriverChoice` no longer take an environment the
name does not read. A record naming the removed provider therefore shows `Local disk`. No control
offers a driver choice: the self-saving `media-storage-driver-select.tsx` was deleted with the
UploadThing driver in `326fd0a7`, and `PATCH /api/settings` still refuses anything but `local`
(`route.test.ts`).

The render test (`main/__tests__/storage-section.test.tsx`) mounts the form with a stored `local`
driver and asserts the driver and root are prose rather than form controls, that a stored `uploadthing`
falls back to `Local disk`, and that quota, reserve and the audit command are in the section.

Verification on this commit:

- `npx vitest run`: 305 files, 2728 tests passed.
- `npm run lint`: 0 errors (247 pre-existing warnings).
- `npm run typecheck`: clean.
- `npm run check:doc-citations`: 99 docs, 0 broken citations.
