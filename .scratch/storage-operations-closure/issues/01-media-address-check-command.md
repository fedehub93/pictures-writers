# 01: Media address check command

**What to build:** An operator can prove that every stored file answers on its canonical address, as a visitor would see it. The command walks the stored-file records, requests each canonical address, reports the totals, names the first failure and exits non-zero when anything fails. It is read-only and takes no arguments. It is the gate before the purge, after a restore and after any change to delivery. The same change closes the delivery response coverage gap: the unsatisfiable-range and suffix-range paths are asserted.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The command mutates nothing and produces the same output when run twice.
- [ ] Every stored file is requested on its canonical address; the summary reports the number of files, successes and failures.
- [ ] The first failure names the file, its address and the status it answered; the process exits non-zero when at least one failure exists.
- [ ] A file whose object is missing is reported as a failure, not as a crash or a stack trace.
- [ ] The delivery route answers an unsatisfiable range with 416 and a suffix range with the tail of the object, both covered at the route's own seam.
- [ ] The command is documented where the other media commands are, including when to run it and what a non-zero exit means.
