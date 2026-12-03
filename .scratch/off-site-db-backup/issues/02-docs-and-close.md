# 02: Make chapter 03 the database procedure, correct the claims

**What to build:** `docs/self-hosting/03-coolify-postgres.md` §4 becomes the one procedure for the
database dump — destination with **Validate**, first dump inspected, missing-backup alert,
retention, download from the bucket, failed-run triage — and every document that today claims a
copy that did not exist is corrected with a date: the `07` §17 tick, the RPO row, appendix E's
pairing sentence and stale 12 GB figure, `00-step-by-step.md:50`, `checklist-finale.md` A. The
glossary gains a "Backup and recovery" section with **Dump**, **Storage backup** and **Off-site
copy**.

**Blocked by:** None. The corrections to what the docs claim today start from the state ticket 01
starts from ("local only"); the acceptance boxes that need the operator's numbers and the closed
state wait for ticket 01.

**Status:** done

- [x] Chapter 03 §4 names `pw-db-backup` and `r2-db-backup` (not `pictures-writers-backups`), covers the validated destination, the schedule `0 3 * * *`, local copy deleted after upload, S3 retention 14, missing-backup alert 1 day, the download-and-restore-from-the-bucket step, and a failed-run triage table in the style of appendix E §E.8.
- [x] Chapter 03 §4 states the pair rule: a database dump and a media archive are restored together and come from the same nightly window; the media side points at appendix E.
- [x] Appendix E gains a forward reference to chapter 03 for the dump, states the pair rule in §E.1 and §E.7.1, and its §E.1 cost line stops saying "circa 12 GB conservati" (the 30-day figure) — it reads ~5.5 GB for the media archive plus the database dumps.
- [x] The runbook §4.1, §4bis and the RPO table describe the running state: while ticket 01 is open they say the dump is local-only and the off-site copy is pending; after it, and only then, "entrambi off-site".
- [x] `07-test-e-verifica.md` §17 loses its S3 tick, replaced by a dated note recording that the tick from 2026-10-23 had no run behind it and that the schedule was local-only at 2026-12-01.
- [x] `00-step-by-step.md:50` records the date the S3 copy landed instead of "S3 da aggiungere".
- [x] `checklist-finale.md` A's S3 line names both buckets, or is removed if it is no longer useful as history.
- [x] `GLOSSARY.md` gains a "Backup and recovery" section after "Product and tenancy" with **Dump**, **Storage backup** and **Off-site copy**, each one or two sentences with its `_Avoid_` line, and the Contents index lists the section.
- [x] `npm run check:doc-citations` passes; `npm run lint`, `npm run typecheck` and the test suite are unchanged runs if code is touched (it is not expected to be).
- [ ] The ticket is closed with the operator's evidence from ticket 01 in the `## Comments`: first run, dump size, restore result, total bucket bytes. — **the total bucket bytes are not read: see the Comment of 2026-12-01.**

## Comments

**2026-12-01 — the documents now say what runs, and one figure is still missing.**

Landed in `5a80c5f4` (this ticket's closing commit follows on its own).

What changed:

- **Chapter 03 §4** is now the one procedure for the dump: the destination `pw-db-backup` /
  `r2-db-backup` with **Validate**, the schedule `0 3 * * *` with S3 enabled, local copy deleted
  after upload, S3 retention 14, missing-backup alert at 1 day, the download-and-restore from the
  bucket, a failed-run triage table in the §E.8 shape, and the pair rule (dump 03:00, archive
  03:30, same night). §4.6 records the encryption decision: R2 at-rest, private bucket, scoped
  token, no client-side encryption.
- **Appendix E** points at chapter 03 for the dump (§E.1, §E.7.1) instead of implying it configures
  both; §E.7.1 now refuses a dump from another night. The cost line reads "dentro i 10 GB gratuiti
  di R2", and the retention is 14 everywhere (E.1, E.3.1, E.4, E.8, E.9, E.10). The 30-day figure
  was already stale: the storage ticket records 14 days of S3 retention since 2026-11-30
  (`.scratch/storage-operations-closure/issues/02-off-site-media-volume-backup.md`), and the
  operator guide's step 5 told the operator to set it. Six places, not one.
- **Runbook** §4.1 says "entrambi off-site" with the date (2026-12-01) and names both buckets; the
  RPO row for a lost VPS and the "DB corrotto" row name `pw-db-backup`; the monthly ritual gains
  the total bytes of the two buckets and the month-to-date spend, the figure ticket 01 left unread.
- **`07` §17**: the S3 tick is gone, replaced by the dated note (tick from `a6240ecb`, 2026-10-23,
  no run behind it; schedule local-only until 2026-12-01).
- **`00-step-by-step.md`**: line 50 records the copy landing on 2026-12-01 instead of "S3 da
  aggiungere", and the phase-1 line that called the backup manual is dated rather than left
  contradicting it; the "Da chiudere" item that still asked to configure the backup is ticked with
  the same date, on the operator's attestation.
- **`checklist-finale.md`** A names both buckets. It is a template, not a record: every line in it
  is still unticked, so the plan can name the right pair without claiming one existed at T-7.
- **`GLOSSARY.md`**: "Backup and recovery" after "Product and tenancy" with **Dump**, **Storage
  backup** and **Off-site copy**, plus the Contents entry. The product vocabulary is generic: the
  buckets are named in the self-hosting docs, not in the glossary.
- **`README.md`** §8: the GDPR line no longer asks for client-side encryption "se possibile" as if
  it were pending; it states what is implemented and where the residual risk is written.

Evidence carried over from ticket 01 (`.scratch/off-site-db-backup/issues/01-off-site-database-dump.md`):

- first run: **Back up now** on 2026-12-01, **Success** with the `r2-db-backup` badge and the object
  in the bucket, as the operator attests; the first scheduled pair is the run of 2026-12-02
  (dump 03:00, archive 03:30).
- dump size: **9,262,762 bytes**.
- restore: throwaway `postgres:18` on loopback 5435, `pg_restore` **exit 0 in 1.39 s**,
  `_prisma_migrations` 100, `User` 2, `PageRoot` 4, `Media` 736; container and volume removed. The
  file was downloaded from the bucket per the operator's run of the guide — a fact the machine
  cannot observe, which is why the docs say "attestato" and not "provato".
- **total bucket bytes: not read.** Ticket 01's last box is open for the same reason, so the
  "inside the 10 GB free tier" statement remains unverified; the arithmetic from the known figures
  is ≈5,6 GB (14 archives of ~390 MB plus 14 dumps of 9,3 MB). The figure is due at the first
  monthly ritual and must be appended here and in ticket 01.

Beyond the boxes: the encryption decision (R2 at-rest, private bucket, scoped token, no client-side
encryption, residual PII exposure named) binds later backup work, so it is recorded as ADR-0048
(`docs/adr/0048-off-site-database-dump.md`) and cited from chapter 03 §4.6, per
`CODING_STANDARDS.md` "Comments, names and docs".

Verification: `npm run check:doc-citations` → 99 docs, 0 broken citations. No code changed, so
lint, typecheck and the test suite are not run for this ticket.
