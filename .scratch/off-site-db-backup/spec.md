# Off-site database dump

**Status:** ready-for-human

## Problem Statement

The Installation's media volume has had an off-site copy since 30 November 2026: a nightly
archive of the mount, uploaded from Coolify's storage backups to Cloudflare R2. The database does
not. Its nightly `pg_dump` runs and succeeds — the last execution is **Success**, local only —
but Coolify writes it to the VPS's own disk, which is the machine the backup exists to survive.

Every document already says otherwise:

- `docs/self-hosting/03-coolify-postgres.md` §4.1–4.2 configures a destination
  (`pictures-writers-backups`) that was never created, and §4.1 itself says "S3 va aggiunto prima
  del cutover";
- the runbook §4.1 lists "database → Backups → schedule giornaliero + S3", and its RPO table says a
  lost VPS is covered by "dump del DB e archivio del volume, **entrambi off-site**";
- appendix E says the dump "copre lo stesso intervallo" and that "dump e archivio si conservano
  insieme";
- `07-test-e-verifica.md` §17 has been ticked "Il file su S3 esiste ed è > 0" since `a6240ecb`
  (2026-10-23);
- `00-step-by-step.md:50` is the only one telling the truth: "backup notturno locale attivo, S3 da
  aggiungere appena disponibile".

The consequence is sharper than a missing checkbox. The restore drill of 30 November
(`.scratch/storage-operations-closure/issues/03-restore-drill.md`) restored the database dump and
the media archive into a scratch environment; both were downloaded from Coolify. It therefore
proved the *archive* is off-site and the *dump* is not — the recovery point of the database is
exactly the copy that disappears with the Host. The runbook promises a pair; only one half of the
pair leaves the machine.

## Solution

1. **A second destination, not a shared one.** A private bucket `pw-db-backup` with its own
   scoped token and its own Coolify destination `r2-db-backup`, beside the media pair
   `pw-media-backup` / `r2-media-backup`.
2. **The database schedule sends to it.** The existing nightly dump keeps `0 3 * * *`, enables
   S3, deletes the local copy after a successful upload, keeps 14 days off-site and alerts when a
   run goes missing.
3. **The pair is captured in the same window.** The media archive moves from `daily` to
   `30 3 * * *`, after the dump, so dump and archive carry the same date.
4. **The copy is read, not just written.** The first dump is downloaded *from the bucket*,
   inspected, and restored into a throwaway Postgres 18; an upload nobody has restored is not a
   backup.
5. **Chapter 03 becomes the one procedure.** It keeps the database dump and is brought to the
   standard appendix E set for the volume; the two point at each other instead of duplicating
   steps.
6. **The documents stop claiming a copy that does not exist.** The false tick, the stale figure,
   the RPO row and the diary line are corrected with dates.
7. **The vocabulary catches up.** "Backup" currently names three different objects; the glossary
   gains one term for each.

## User Stories

1. As an operator, I want the nightly dump outside the VPS, so that losing the Host does not
   lose the database.
2. As an operator, I want dump and archive from the same night, so that one restore rebuilds a
   consistent pair.
3. As an operator, I want the off-site copy proven by a restore from the bucket, so that
   "off-site" is a tested fact rather than a configuration.
4. As an operator, I want the dump credentials in Coolify and the password manager only, so that
   the application container never holds a backup key.
5. As an operator, I want a failed or missing run to raise an alert, so that a silent gap is not
   discovered during a recovery.
6. As an owner, I want to stay inside R2's free tier without silently losing recovery window, so
   that cost and safety are both known quantities.
7. As a maintainer, I want one procedure per object, so that a second person can reproduce the
   setup without reading two half-true chapters.
8. As a reader, I want the runbook and the test plan to describe what actually runs, so that a
   recovery does not start from a promise.

## Implementation Decisions

**Two buckets, two tokens, two destinations.** `pw-db-backup` / `r2-db-backup` beside the existing
`pw-media-backup` / `r2-media-backup`. Rejected: widening the media token to both families (one
leaked or rotated credential, or one lifecycle rule, would cross a boundary that has no reason to
cross), and keeping `pictures-writers-backups` (documented once, never created, and a name that
says "backup" without saying which object).

**Two mechanisms, one property.** The volume uses Coolify *storage backups* (a `.tar.gz` of a
mount); the database uses the database service's own schedule (`pg_dump`). "Off-site" is what they
share; the procedure, the page in Coolify and the retention semantics differ.

**Retention 14 days on both, local copy deleted after upload, missing-backup alert at 1 day.** The
unit of recovery is the pair from the same night; the media archive does not reach beyond 14 days,
so dump days without a matching archive do not rebuild the library. A longer history is WAL
archiving/PITR, which is a separate decision (runbook §4.4), not a longer retention on this
schedule.

**The 10 GB free tier is a monitoring threshold, not a cap.** Estimated: 14 media archives of
~390 MB ≈ 5.5 GB, plus 14 dumps of the 54 MB database measured at cutover and the < 200 MB
`01-analisi-e-piano.md` estimates ≈ 0.8–2.8 GB, for 6.3–8.3 GB. `Maximum storage` stays at 0 on
both schedules: Coolify's cap deletes the oldest archives without an alert, so using it to hold a
budget would shorten the recovery window invisibly. The monthly ritual records total bytes and
month-to-date spend; crossing ~9 GB is an explicit choice between paying cents
($0.015/GB-month, egress free) and shortening the window.

**Schedule pairing.** Dump `0 3 * * *`, archive media `30 3 * * *`, dump first. The 30 November
drill paired a 03:00 UTC dump with a 16:25 UTC archive; a pair is now defined as both objects
captured in the same nightly window, and a restore that mixes nights is a mistake.

**The proof is a restore from the bucket.** Download the first dump from R2, check the size and
`pg_restore -l`, restore it into a throwaway `postgres:18` (§E.7.2 procedure), then tear it down;
the application is not started and no production variable is copied. The full restore drill
(E.7) stays the media volume's, run quarterly.

**Encryption: server-side, documented.** R2 encrypts at rest; the bucket is private, the token is
scoped, retention is 14 days. `docs/self-hosting/README.md:145` asks for client-side encryption
"se possibile": it is not implemented, because Coolify uploads the dump as produced and
client-side encryption would need a script — the second mechanism appendix E §E.2 rejected. The
residual risk is written down with it: the dump carries users, contacts and cleartext
`Session.token`, so a leaked token exposes them; rotation stays annual as in E.9. A contractual
requirement for client-side encryption later is its own ticket.

**One canonical procedure.** Chapter 03 §4 stays with the database and is brought to the standard
appendix E sets: destination with **Validate**, first dump inspected, missing-backup alert,
retention, download from the bucket, failed-run triage. Appendix E gains a forward reference and
the pair rule; it does not repeat the dump steps.

**Truth in the documents.** The `07` §17 tick is removed and replaced by a dated note; the RPO row
is corrected until ticket 01 lands and verified after; `00-step-by-step.md:50` records the date the
copy landed; `checklist-finale.md` A names both buckets; appendix E §E.1's "circa 12 GB" is the
30-day figure and becomes ~5.5 GB plus the dumps.

**Vocabulary.** A new "Backup and recovery" glossary section with **Dump**, **Storage backup** and
**Off-site copy**, so that "backup" alone stops meaning three objects with three different
retentions and three different restore paths.

## Testing Decisions

No application code changes, so no unit or integration test is due. What must be verified:

- **The off-site path** — a dump downloaded from `pw-db-backup` restores into an empty Postgres 18
  and lists the expected tables. Verified by running it, recorded in ticket 01.
- **The pair** — the dump and the archive of the same night exist, from the same window. Verified
  in **Executions** on both schedules.
- **The app environment** — `printenv | grep -iE 'r2|aws|backup|s3'` is empty in the app container,
  and no deploy was needed.
- **The documents** — `npm run check:doc-citations` passes, and every claim the tickets change is
  true at the moment it is written.

## Out of Scope

- WAL archiving / point-in-time recovery.
- Client-side encryption of the dump.
- Encrypting or filtering the dump's contents (for example excluding `Session`), which Coolify's
  schedule does not offer.
- A second S3 destination as a provider fallback.
- The Fleet provisioning plan's backup paragraph (`.scratch/provisioning/runbook.md:118`), which
  still puts dumps inside Hetzner's own snapshots. It is a `needs-triage` plan for a product that
  does not exist yet; when it is revived, this decision supersedes that paragraph.
- Alerting on total bucket size: the monthly ritual covers it until the number moves.

## Further Notes

- Until ticket 01 lands, four documents overstate the state (runbook §4.1 and the RPO row,
  appendix E's pairing sentence, `07` §17). Ticket 02 corrects them and can start before the
  operator works, because the corrected statement is "local only, off-site pending" — the one the
  evidence already supports.
- The database dump and the media archive are the two halves of one recovery: neither alone
  rebuilds a working library, which is why the pair rule is in the docs rather than in someone's
  memory.
- Media figures for the estimate: 12,134 files and 390,130,824 bytes at the 30 November drill;
  12,026 and 387,748,620 at 24 November (appendix E §E.6). The archive is the growing term.
