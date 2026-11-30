# 08: Close the tracker

**What to build:** The tracker holds only work that is actually open. The finished media epics are closed, the two execution tickets are closed with the evidence the operator reported, and the paused provisioning tickets stop looking grabbable.

**Blocked by:** 02, 03, 04, 07, `storage-location/15`

**Status:** ready-for-agent

- [ ] `media-pipeline`, `media-module-refactor`, `media-library-ux`, `media-folders` and `scalable-digital-download` are done.
- [ ] `storage-location/09` and `media-library-ux/01` record why their unrun acceptance box was not run; the box stays unboxed unless the check actually ran.
- [ ] `provisioning/02` and `provisioning/08` are marked superseded with a pointer to the tickets that delivered their scope.
- [ ] `storage-location/15` is done, with the purge, the provider resolving nothing and the token removal recorded in a dated comment.
- [ ] `local-storage-completion/01` is done, with the upload-survives-redeploy check, the restore drill and the runbook section recorded in a dated comment.
- [ ] Every closure has its own `docs(<area>): close the <ticket> ticket` commit, and `git status` is empty.
- [ ] `npm run check:doc-citations` passes.
