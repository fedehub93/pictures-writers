# 03: Restore drill of the media volume

**What to build:** A restore has been rehearsed end to end from the off-site archive into a scratch environment, a restored file is served through its canonical address, and the duration is known. The evidence is recorded in the ticket that owns the drill.

**Blocked by:** 02. May run before or after the purge: the archive and the dump are the source, and running it while the provider still serves keeps a fallback.

**Status:** ready-for-human

- [x] The scratch environment uses a restored database dump, not the live database, and is separate from production.
- [x] The archive is restored into an empty root and the restored file count matches the archive's.
- [x] The media audit reports zero missing, zero orphaned and zero unresolved.
- [x] The address check from ticket 01 passes over every stored file in the scratch environment.
- [x] At least one restored file answers on its canonical address with the content type its record declares.
- [x] The duration from starting the restore to serving the first file is recorded, together with every step where the runbook and reality differed.

## Comments

**2026-11-30 — the drill ran on the operator's machine, before the purge (`08352c88`, `f78f4aec`; guide `9379c1e6`, `25b57e0b`).**

Scratch environment: a dedicated PostgreSQL 18 container (`pw-restore-db`, loopback port 5435) and
an empty media root under the temp directory, both separate from the Installation. Sources: the DB
dump `pg-dump-pictures_writers-1796007604` (2026-11-30 03:00 UTC) and the volume archive
`...media-storage-1796055903.tar.gz` (2026-11-30 16:25 UTC), downloaded from Coolify. The dump was
sanitized with `scripts/sanitize-dev-dump.sql` before the app read it; the app ran with
`AUTOMATIONS_DEV_PUMP=off` and `UPLOADTHING_TOKEN` empty, and no production variable was copied.
The purge in `storage-location/15` had not run; the drill is valid before it because the purge
touches neither the archive, the dump nor the volume. The spec's safety order now records that
revision (`.scratch/storage-operations-closure/spec.md`, "Safety order, revised 2026-11-30").

Results:

- restore into the empty root: **12.134 files**, 390.130.824 bytes; archive entries 12.134; match.
- `npm run media:audit`: `files: 742`, `local=742`,
  `accounted=localAccounted=localOnDisk=390130824`, `objects: accounted=12134 onDisk=12134
  missing=0 orphaned=0`, `unresolved: 0`, exit 0. (The first audit ran before the token was
  blanked: `dotenv/config` loaded the checkout's `.env` and configured `uploadthing`, so it
  printed `configured drivers: local uploadthing`. No record is remote, so nothing called the
  provider. The app and the later commands ran with the token empty.)
- `npm run media:check-addresses` (final run, after `08352c88` and `f78f4aec`): `files: 742`,
  `succeeded: 742`, `failed: 0`, `first failure: none`, exit 0, 10.6 s.
- `386860df-7401-4b6e-a6db-067e0de04177/1/original` answered `308` (the router's trailing-slash
  hop) and then `200` with `content-type: image/jpeg`, the type its record declares.
- duration **4m28s** from t0 (17:51:30.97, start of the DB restore) to the first `200`
  (17:55:59): `pg_restore` 1.5 s, extraction 6.4 s, audit 26 s, the rest app start/compile plus
  about 24 s between the two manual commands. Download excluded: both files were downloaded before
  the run (17:44 and 17:46). The host was Windows with Docker, not a VPS, so the number is a lower
  bound: a production recovery adds the image pull/deploy and the network transfer.
- the check was then proved non-vacuous: moving one original out of the root made it report
  `succeeded: 741`, `failed: 1`,
  `first failure: 003c44e9-… /media/386860df-…/1/original status=404`, exit 1. Restored, the next
  run was 742/742 again.

Deviations from the runbook, and the fixes they produced:

- **The address check was green for the wrong reason.** The canonical address of an extensionless
  original (`.../original`) answers a `308` from the Next router, not the delivery route; with
  `redirect: "manual"` the command counted that as success, so a missing object could pass the
  purge gate. `address-check.ts` now follows same-origin redirects (max 3) and still leaves the
  provider hop alone; a redirect without a target, or a longer chain, is a failure, and the whole
  chain shares one ten-second budget. Four tests cover the followed redirect, the missing target,
  a redirect without a target and a loop; the missing-file run above is the proof. Landed in
  `08352c88` and `f78f4aec`. The redirect tests inject the transport because the `308` is the Next
  router's, not the route handler's; the route-level proof is the drill itself, which hit the real
  server.
- **E.7 had no database restore, no app start and no pump warning.** Appendix E §E.7 now carries
  the disposable DB, the dump, the sanitize step, the empty root, the count check, the app
  environment, the two gates, the content-type proof and the teardown. Landed in `9379c1e6`.
- **`npm run dev -- --port 3001` did not pass the port** (npm read `--port` as its own flag on this
  npm); the drill used `node node_modules/next/dist/bin/next dev -p 3001`, and the guide now says
  `npx next dev -p 3001`.
- **The checkout's `.env` still configures the provider.** `import "dotenv/config"` in the media
  scripts loads `.env` (not `.env.local`), so the first audit printed `configured drivers: local
  uploadthing` even with the app's token empty. It was a read-only audit over local records, but
  E.7.1 now says to blank `UPLOADTHING_TOKEN` for the drill.
- **Dump 03:00 UTC, archive 16:25 UTC.** They matched exactly (742 records, 12.134 objects), but
  the pair came from different windows; a pair captured at the same moment removes the risk.
- **`next dev` starts the automation pump.** Against a restored production dump it would execute
  production automations, with email and webhook side effects; `AUTOMATIONS_DEV_PUMP=off` is now
  in the guide and is not optional.

Teardown: the scratch container and volume were removed and the extracted root deleted; the
archive and dump remain on the operator's Desktop. `git status` is clean. Ticket 01 stays done; the
redirect defect it shipped is recorded there as a follow-up comment.

Verification for the code: `npm run typecheck` 0; `npm run lint` 0 errors (250 pre-existing
warnings); `npm run test:run` 309 files / 2812 tests; `npm run check:doc-citations` 98 docs, 0
broken.

The ticket stays `ready-for-human`: every box is ticked and the evidence is above, but the tracker
reserves the close to the owner.
