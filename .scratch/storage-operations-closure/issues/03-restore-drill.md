# 03: Restore drill of the media volume

**What to build:** A restore has been rehearsed end to end from the off-site archive into a scratch environment, a restored file is served through its canonical address, and the duration is known. The evidence is recorded in the ticket that owns the drill.

**Blocked by:** 02. Run after the provider purge, when the off-site copy is the only copy.

**Status:** ready-for-human

- [ ] The scratch environment uses a restored database dump, not the live database, and is separate from production.
- [ ] The archive is restored into an empty root and the restored file count matches the archive's.
- [ ] The media audit reports zero missing, zero orphaned and zero unresolved.
- [ ] The address check from ticket 01 passes over every stored file in the scratch environment.
- [ ] At least one restored file answers on its canonical address with the content type its record declares.
- [ ] The duration from starting the restore to serving the first file is recorded, together with every step where the runbook and reality differed.
