# Take the nightly database dump off the Host into its own bucket

**Status**: accepted

The Installation's media volume has had an off-site copy since 30 November 2026: Coolify's storage
backup archives the mount and uploads it to a private Cloudflare R2 bucket. The database did not.
Its nightly `pg_dump` succeeded and stayed on the VPS's own disk, which is the machine the backup
exists to survive — while the runbook and appendix E described the dump and the archive as a pair
that both left the machine.

The database schedule now uploads to a **second, private R2 bucket**, `pw-db-backup`, through its
own scoped token and its own Coolify destination `r2-db-backup`, beside the media pair
`pw-media-backup` / `r2-media-backup`. The existing schedule keeps `0 3 * * *` and its database
selection, enables S3, deletes the local copy after a successful upload, keeps 14 days off-site and
alerts after one day without a backup. The media archive moves to `30 3 * * *`, so the two objects
of a recovery come from the same nightly window. The upload is proven by restoring the first dump
**downloaded from the bucket** into a throwaway PostgreSQL 18 — attested by the operator on
2026-12-01, because the file's provenance cannot be observed from the machine; an upload nobody has
restored is not a backup.

Retention is 14 days on both because the unit of recovery is the pair from one night, and the media
archive has no history beyond its own window: a dump day without a matching archive rebuilds
nothing. A longer history is WAL archiving/point-in-time recovery, a separate decision. The 10 GB
of R2's free tier is a **monitoring** figure, not a cap: Coolify's `Maximum storage` deletes the
oldest archives without an alert, so using it to hold a budget would shorten the window invisibly.
The monthly ritual reads the total bytes of both buckets and the month-to-date spend.

Encryption stays server-side. R2 encrypts at rest, the bucket is private, the token is scoped to one
bucket and retention is 14 days; client-side encryption would need the script mechanism appendix E
rejects. The dump carries users, contacts and cleartext `Session.token`, so a leaked token exposes
them: tokens rotate annually, and a contractual requirement for client-side encryption later is its
own ticket. Excluding `Session` from the dump is not offered by the schedule and is also out of
scope.

Consequences:

- One canonical procedure: `docs/self-hosting/03-coolify-postgres.md` §4 owns the dump; appendix E
  owns the media archive, states the pair rule and points at it.
- Two buckets, two tokens, two destinations: rotating or revoking one credential or lifecycle rule
  never touches the other recovery object.
- No backup credential exists in the application environment; the token lives in Coolify and the
  password manager only, and no deploy was needed to add it.
- The first scheduled pair is the run of 2026-12-02 (dump 03:00 UTC, archive 03:30); a restore that
  mixes two nights is a mistake, and §E.7.1 refuses a dump from another night.
- The monthly ritual now covers the bucket bytes, because the free tier is not enforced by Coolify.

## Considered options

- **Share the media bucket and token** (chosen against): one credential and one lifecycle rule would
  cross a boundary that has no reason to cross, and a rotation would touch two recovery objects at
  once.
- **Keep the documented `pictures-writers-backups`** (chosen against): named once in chapter 03,
  never created, and a name that says "backup" without saying which object.
- **Client-side encryption via a script** (chosen against): a second mechanism to maintain per
  Installation, which appendix E rejects for the archive; the residual risk is written down instead.
- **Coolify `Maximum storage` as a cost ceiling** (chosen against): it deletes the oldest archives
  silently, so the recovery window would shrink without an alert.
- **A second S3 destination as a provider fallback** (chosen against): two providers for one object
  doubles the credential surface before there is a failure that needs it.
