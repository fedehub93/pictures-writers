# 02: Off-site media volume backup

**What to build:** The storage root has a copy outside the VPS, so losing the server no longer loses the library. A nightly archive of the volume is copied to object storage with a thirty-day retention, configured on the host and not in the application container. A step-by-step guide covers the bucket, the host client, the schedule, the Coolify side, the first archive and what to check when a run fails.

**Blocked by:** None (can start immediately). Must complete before the provider purge in `storage-location/15`.

**Status:** ready-for-human

- [ ] The bucket exists, versioning is on, and a lifecycle rule removes archives older than thirty days.
- [ ] A nightly run is scheduled on the host, and a failed run is visible without reading the application logs.
- [ ] The copy credentials are in neither the application environment nor the repository.
- [ ] The first archive was downloaded and its contents inspected against the file count the volume reports.
- [ ] The guide lets a second person configure it from scratch, including how to verify the Coolify volume mount and confirm that no application variable had to change.
- [x] The operations runbook points at the guide and states that the recovery point is now off-site.

## Comments

**2026-11-30 — guide landed on Coolify's own storage backups (commit `293a7973`); the host steps
await the operator.**

First draft built a host script — `systemd` timer, `rclone`, dead-man switch. Then the check on
Coolify: the platform already archives an application's volume mounts. **Application → Backups →
Storage backups** creates the `.tar.gz`, uploads it to an S3-compatible destination, applies
retention and notifies on failure; the API exposes the same schedule
(`PUT /api/v1/applications/{uuid}/storages/{storage_uuid}/backups`). The script, its timer, its
log rotation and its healthcheck were duplicate infrastructure: none of them landed on this
branch.

What landed:

- `docs/self-hosting/appendice-e-backup-off-site-media.md` — bucket and scoped R2 token, the S3
  destination in Coolify, the schedule on the `media-storage` volume (daily, stop containers
  during archive, S3 copy, local copy deleted, 30-day S3 retention), the proof that no
  application variable changes, the first-archive inspection against the volume count and a
  file hash, the restore, the failed-run triage, and the path for more installations.
- `docs/self-hosting/08-operations-runbook.md` — §4bis.5 names the off-site recovery point and
  verifies it in **Backups → Executions**; §4.1 and the daily ritual say storage backup; the RPO
  table says "off-site".
- `docs/self-hosting/README.md` — appendix E in the index.

Boxes: the runbook box is ticked; the others stay open because they need Cloudflare and the
Coolify UI, not this repository. "Versioning is on" is not satisfiable on R2 — Cloudflare does not
implement `PutBucketVersioning` — and the spec allows "versioning or a lifecycle rule". The guide
uses the schedule's 30-day retention as the mechanism, with an optional bucket lifecycle rule as a
guard.

Verification run: `npm run check:doc-citations` → 98 docs, 0 broken citations. `npm run lint` →
0 errors (250 pre-existing warnings). No application code changed.

Remaining for the operator: E.3 bucket, token and destination; E.4 schedule; E.5 proof that the
app environment is untouched; E.6 first archive downloaded and counted; E.7 restore drill
(ticket 03). If the application page has no **Storage backups**, the Coolify version predates the
feature: update Coolify (runbook §6.2) rather than rebuilding the script.


