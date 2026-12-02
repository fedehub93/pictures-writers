# 04: Remove the UploadThing driver and the legacy provider grammar

**What to build:** The product no longer offers or recognises the provider. One change deletes the UploadThing storage driver, its dependency, the environment value that selected it, the build-time rewrite of legacy asset addresses, the provider host grammar and the loader's legacy branch. The storage seam stays with one implementation and one contract suite. A stored file whose record names the removed driver is reported by the audit as unknown rather than resolved.

**Blocked by:** `storage-location/15` (the purge uses the driver to delete the objects, and the token leaves the environment there)

**Status:** done

- [x] The driver list has one entry, and the settings contract refuses any other value.
- [x] The provider dependency, the environment value and the provider host grammar are gone from the repository.
- [x] A legacy asset address answers the delivery route's 404 instead of redirecting to the provider.
- [x] The storage contract suite runs once, against the remaining driver, and passes.
- [x] The guard that forbids provider references in user paths fails if the provider reappears.
- [x] The rendition-token debt is closed by removal: with no remote row possible, the token never encodes a provider address, and the debt entry says so.
- [x] The audit reports a stored file that names the removed driver as unknown rather than crashing on it.

## Comments

**2026-12-02** — Closed by `326fd0a7`.

One driver remains. `STORAGE_DRIVERS` is `["local"]`, `storageConfigFromEnv` ignores a
leftover `MEDIA_STORAGE_DRIVER`, and `PATCH /api/settings` refuses every value except `local`.
The UploadThing driver, its `uploadthing` dependency, the `UPLOADTHING_TOKEN`/`MEDIA_STORAGE_DRIVER`
entries in the environment files, the `/assets/:id` rewrite in `next.config.mjs`, the provider host
grammar in `url.ts`/`image-ladder.mjs`, and the loader's legacy branch are deleted. The storage
seam stays: `driver.ts`, `local.ts`, the contract suite parameterised from `STORAGE_DRIVERS`
(one run today), and the "adding a driver" recipe.

Delivery has one shape: a stored file whose record names `local` streams from the volume; any
other recorded name, including the removed provider, answers `404`. The resume/redeliver redirect
helpers and the remote branch of both delivery routes are gone. `/assets/<key>/` now answers `404`
too, because the build-time rewrite no longer exists.

`resolveMediaDriverName` treats a missing or unknown recorded name as unresolved, so the audit
reports `unknown-driver` and the driver bucket `unknown` instead of resolving the removed provider.
Both backfills, replace cleanup, permanent deletion and the re-home report such a row as skipped
or failed rather than crashing. The `?mt=` token can no longer carry a provider address; the known
debt entry now states that the debt is closed by removal.

The relink command was deleted with the grammar: its entire input was provider-object recognition.
Re-home and purge remain as generic seam consumers, but their provider-specific tests (and the
fake UploadThing client) are deleted with the paths they exercised.

Verification on this commit:

- `npx vitest run`: 304 files, 2725 tests passed.
- `npm run lint`: 0 errors (249 pre-existing warnings).
- `npm run typecheck`: clean.
- `npm run check:doc-citations`: 99 docs, 0 broken citations.
- `npm run build:agent`: succeeded, with no `/api/uploadthing` or `/assets` rewrite in the route
  table; `next start` against `.env.agent` answered `404` for `/assets/legacy-id/` and for
  `/media/default/nope/1/original/`.
