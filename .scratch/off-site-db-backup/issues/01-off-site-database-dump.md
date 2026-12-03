# 01: Off-site database dump

**What to build:** The nightly `pg_dump` leaves the VPS. A private bucket `pw-db-backup` on
Cloudflare R2 receives it through its own scoped token and its own Coolify destination
`r2-db-backup`; the existing database schedule keeps `0 3 * * *`, enables S3, deletes the local copy
after a successful upload, keeps 14 days off-site and alerts when a run goes missing. The media
archive moves to `30 3 * * *` so the pair is captured in the same window. The first dump is
downloaded **from the bucket** and restored into a throwaway Postgres 18.

**Blocked by:** None.

**Status:** done

- [x] The bucket `pw-db-backup` exists on R2, european region, **private**, with no public access and no custom domain. Optional guard: an Object Lifecycle Rule deleting objects after 14 days.
- [x] The token is `Object Read & Write`, **Only for specific buckets** → `pw-db-backup`; the secret lives in the password manager and in Coolify only, never in the application environment nor in the repository.
- [x] The Coolify S3 destination `r2-db-backup` is added — endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto`, bucket `pw-db-backup` — and **Validate** answers green.
- [x] The database schedule is `0 3 * * *`, **Specific databases** → `pictures_writers`, S3 enabled on `r2-db-backup`, local copy deleted after upload, local retention `0`, S3 retention `14` days, missing-backup alert after `1` day, team notifications configured.
- [x] The media storage schedule (app → Backups → Storage backups) moves from `daily` to `30 3 * * *`, so the archive follows the dump in the same nightly window.
- [x] **Back up now** ends **Success** with the `r2-db-backup` badge in **Backup Availability**, and the dump object is in the bucket.
- [x] The first dump is downloaded **from the bucket**, its size is recorded, `pg_restore -l` lists `_prisma_migrations`, `User`, `PageRoot` and `Media`, and it restores into a throwaway `postgres:18` (procedure: appendix E §E.7.2) without starting the application. The container and its volume are removed afterwards.
- [x] `docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'` prints nothing and no deploy was needed.
- [ ] The total bytes of `pw-media-backup` + `pw-db-backup` are read from the R2 dashboard and written here, with the month-to-date spend; the figure is inside the 10 GB free tier. — **not read at closure (2026-12-01): the free-tier statement is unverified.**

**Operator guide:** [`01-step-by-step.md`](./01-step-by-step.md) — comandi, valori attesi e prove per
ogni casella.

## Comments

**2026-12-01 — points 7 and 8 verified against the first off-site dump.**

The operator's file (browser download, path flattened into the filename):
`data_coolify_backups_databases_root-team-0_pictures-writers-db-3dgmvoorsek2zn1t5x3tgkde_pg-dump-pictures_writers-1796122362-kpuxv2y3h9ednuo7rxgwgnxn.dmp`,
**9,262,762 bytes**, SHA-256 `BD65FB96A798D8C49C212954F7358B6A4EF7784916302B5DE74BB87970AFAD25`.

`pg_restore -l` header: created `2026-12-01 10:52:43 UTC`, `dbname: pictures_writers`,
`TOC Entries: 568`, `Compression: gzip`, `Format: CUSTOM`, dumped from/by PostgreSQL `18.6`.
The TOC lists `TABLE public Media`, `PageRoot`, `User` and `_prisma_migrations`. The listing prints
identifiers **unquoted**: a search for `TABLE public "Media"` matches only the ACL entries, not the
table — the guide's expected output was corrected.

Restore: throwaway `postgres:18` (`pw-db-restore-check`, loopback `5435`, dedicated volume),
`pg_restore --no-owner --no-privileges --clean --if-exists --single-transaction --exit-on-error`
into `pictures_writers_restore`: **exit 0 in 1.39 s**. Counts: `_prisma_migrations` **100**,
`User` **2**, `PageRoot` **4**, `Media` **736**; latest migration
`20261124100000_add_media_folders` finished 2026-11-26. The application was never started and no
production variable was used. Teardown: container and volume removed; the `.dmp` remains on the
operator's Desktop.

The file's provenance is not observable from the machine: if it came from `pw-db-backup` in R2 (and
not from Coolify **Executions**), point 7's "downloaded from the bucket" is satisfied. Point 8 is
satisfied as run. Steps 6–8 of `01-step-by-step.md` now match the real object name/format and the
real TOC output.

**2026-12-01 — closed on the owner's instruction, with one named gap.**

The operator ran every step of `01-step-by-step.md` on 2026-12-01. Boxes 1–8 are ticked on that
attestation; 7 and 8 are also verified above (dump header, TOC, restore exit 0, counts, teardown).

The last box is **not** ticked: the total bytes of `pw-media-backup` + `pw-db-backup` and the
month-to-date spend were not read from the R2 dashboard, so the "inside the 10 GB free tier"
statement is unverified. The spec's estimate is 9,262,762 B for today's dump (one object) plus
~5.5 GB of 14 media archives, ≈5.8 GB, but an estimate is not a reading. The figure is due at the
first monthly ritual (runbook §1) and must be appended here; ticket 02's last acceptance box
("total bucket bytes" in the comments) depends on it.

The pair rule was also not verified at closure: the `Back up now` dump is from 10:52 UTC today, so
the first scheduled pair is the run of 2026-12-02 03:00 (dump) + 03:30 (archive). Check both in
**Executions** tomorrow.

Landed in `6b274d18`.
