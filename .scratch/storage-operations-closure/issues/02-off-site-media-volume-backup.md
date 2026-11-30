# 02: Off-site media volume backup

**What to build:** The storage root has a copy outside the VPS, so losing the server no longer loses the library. A nightly archive of the volume is copied to object storage with a thirty-day retention, configured on the host and not in the application container. A step-by-step guide covers the bucket, the host client, the schedule, the Coolify side, the first archive and what to check when a run fails.

**Blocked by:** None (can start immediately). Must complete before the provider purge in `storage-location/15`.

**Status:** ready-for-human

- [ ] The bucket exists, versioning is on, and a lifecycle rule removes archives older than thirty days.
- [ ] A nightly run is scheduled on the host, and a failed run is visible without reading the application logs.
- [ ] The copy credentials are in neither the application environment nor the repository.
- [ ] The first archive was downloaded and its contents inspected against the file count the volume reports.
- [ ] The guide lets a second person configure it from scratch, including how to verify the Coolify volume mount and confirm that no application variable had to change.
- [ ] The operations runbook points at the guide and states that the recovery point is now off-site.
