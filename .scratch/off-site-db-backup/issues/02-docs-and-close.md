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

**Status:** ready-for-agent

- [ ] Chapter 03 §4 names `pw-db-backup` and `r2-db-backup` (not `pictures-writers-backups`), covers the validated destination, the schedule `0 3 * * *`, local copy deleted after upload, S3 retention 14, missing-backup alert 1 day, the download-and-restore-from-the-bucket step, and a failed-run triage table in the style of appendix E §E.8.
- [ ] Chapter 03 §4 states the pair rule: a database dump and a media archive are restored together and come from the same nightly window; the media side points at appendix E.
- [ ] Appendix E gains a forward reference to chapter 03 for the dump, states the pair rule in §E.1 and §E.7.1, and its §E.1 cost line stops saying "circa 12 GB conservati" (the 30-day figure) — it reads ~5.5 GB for the media archive plus the database dumps.
- [ ] The runbook §4.1, §4bis and the RPO table describe the running state: while ticket 01 is open they say the dump is local-only and the off-site copy is pending; after it, and only then, "entrambi off-site".
- [ ] `07-test-e-verifica.md` §17 loses its S3 tick, replaced by a dated note recording that the tick from 2026-10-23 had no run behind it and that the schedule was local-only at 2026-12-01.
- [ ] `00-step-by-step.md:50` records the date the S3 copy landed instead of "S3 da aggiungere".
- [ ] `checklist-finale.md` A's S3 line names both buckets, or is removed if it is no longer useful as history.
- [ ] `GLOSSARY.md` gains a "Backup and recovery" section after "Product and tenancy" with **Dump**, **Storage backup** and **Off-site copy**, each one or two sentences with its `_Avoid_` line, and the Contents index lists the section.
- [ ] `npm run check:doc-citations` passes; `npm run lint`, `npm run typecheck` and the test suite are unchanged runs if code is touched (it is not expected to be).
- [ ] The ticket is closed with the operator's evidence from ticket 01 in the `## Comments`: first run, dump size, restore result, total bucket bytes.

## Comments
