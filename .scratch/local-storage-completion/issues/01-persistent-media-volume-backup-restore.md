# 01: Persistent media volume, backup and restore

**What to build:** The production Installation keeps its locally stored media across redeploys. The local storage root lives on a persistent volume, that volume is part of the backup alongside the database, and a restore has been rehearsed. In development the default root stays inside the project and is ignored by version control.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] A persistent volume is mounted at the local storage root in production, and the root is set through the existing environment variable.
- [ ] A file uploaded after the volume exists is still served after a redeploy.
- [x] The development default root is excluded from version control.
- [x] The backup procedure includes the media volume alongside the database.
- [x] A restore has been performed into a scratch environment and a restored file is served through its delivery address.
- [x] The operations runbook records the volume path, the backup command and the restore steps.

## Comments

**2026-11-19** — Progress; the ticket stays open because the two file-level checks need the
deploy that ships the delivery route and the selector. On production today `origin/master` has
neither `src/app/media/[...path]/route.ts` nor `a0d4c4e5` (the library selector), and the
`Media.storageDriver` column is not migrated, so a local upload could not be served and the
`storageDriver` query cannot run.

Done:

- `/.media-storage/` excluded in `.gitignore` (`e3aa8243`), the development default root.
- A volume named `media-storage` is mounted at `/data/media` on the production app, and
  `MEDIA_STORAGE_LOCAL_ROOT=/data/media` is set there. A marker file survived a redeploy;
  the container writes as root and the mount is writable.
- A daily storage backup is scheduled for that volume. The first run succeeded, the archive was
  downloaded and its contents inspected. It is local-only for now: no off-site copy of the
  volume exists yet, and the procedure still says so.
- Hetzner automatic VPS backups are active, which currently covers the volume against losing
  the server.

Deferred to the deploy: the upload-then-redeploy check, the restore drill, and the runbook
section. The restore drill also needs the future dump, which will carry the media migrations.

**2026-12-03 — closed on the owner's instruction through `storage-operations-closure/08`; one box
stays unboxed.**

Volume and environment: production mounts `media-storage` at `/data/media` with
`MEDIA_STORAGE_LOCAL_ROOT=/data/media`; `/.media-storage/` is the ignored development default
(`e3aa8243`). The volume is part of the backup: Coolify archives it nightly to R2 with 14-day
retention; `storage-operations-closure/02`, runbook §4bis.5 and appendix E own the schedule, the
first-archive inspection and the restore procedure.

Restore drill: ran on 2026-11-30 in a scratch environment (PG 18 container on port 5435, empty
media root, sanitized dump `pg-dump-pictures_writers-1796007604`, archive
`...media-storage-1796055903.tar.gz`). 12,134 files / 390,130,824 bytes restored and counted;
`media:audit` reported 742 local files, 12,134 objects, 0 missing, 0 orphaned, 0 unresolved;
`media:check-addresses` reported 742/742 succeeded and 0 failed;
`386860df-…/1/original` answered `200` with `image/jpeg`; 4m28s from the DB restore start to the
first `200`. The full run, its deviations and the fixes they produced are in
`storage-operations-closure/03`.

Runbook: `docs/self-hosting/08-operations-runbook.md` §4bis.4 (volume path and mount verification),
§4bis.5 (backup and restore, with the off-site recovery point), §4bis.6/§4bis.6bis (audit and
address check) and appendix E (`appendice-e-backup-off-site-media.md`) name the volume path, the
backup and the restore steps.

The upload-survives-redeploy box stays unboxed. No dedicated upload-then-redeploy run is recorded:
the 2026-11-19 note records a marker file surviving a redeploy, and the 730 local files written on
2026-11-24 were still served after the 2026-12-02 deploy with `media:check-addresses` green, but
neither is the check as written. The box stays unboxed until that run is recorded; the owner
accepted closing the ticket with the gap named rather than leaving the ticket open.

Verification on this docs-only closure: `npm run check:doc-citations` 99 docs / 0 broken,
`npm run lint` 0 errors (247 pre-existing warnings), `npm run typecheck` clean, full Vitest suite
305 files / 2728 tests passed.

