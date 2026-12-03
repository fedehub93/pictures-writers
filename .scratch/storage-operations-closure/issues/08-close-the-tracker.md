# 08: Close the tracker

**What to build:** The tracker holds only work that is actually open. The finished media epics are closed, the two execution tickets are closed with the evidence the operator reported, and the paused provisioning tickets stop looking grabbable.

**Blocked by:** 02, 03, 04, 07, `storage-location/15`

**Status:** done

- [x] `media-pipeline`, `media-module-refactor`, `media-library-ux`, `media-folders` and `scalable-digital-download` are done.
- [x] `storage-location/09` and `media-library-ux/01` record why their unrun acceptance box was not run; the box stays unboxed unless the check actually ran.
- [x] `provisioning/02` and `provisioning/08` are marked superseded with a pointer to the tickets that delivered their scope.
- [x] `storage-location/15` is done, with the purge, the provider resolving nothing and the token removal recorded in a dated comment.
- [x] `local-storage-completion/01` is done, with the upload-survives-redeploy check, the restore drill and the runbook section recorded in a dated comment.
- [x] Every closure has its own `docs(<area>): close the <ticket> ticket` commit, and `git status` is empty.
- [x] `npm run check:doc-citations` passes.

## Comments

**2026-12-03 — closed.**

The tracker now holds only open work. Each closure landed on its own commit:

- `c5c25e39` — `docs(media): close the media-pipeline spec`
- `f7f6510d` — `docs(media): close the media-module-refactor spec`
- `40c6ae1b` — `docs(media): close the media-library-ux spec`
- `4cc8c262` — `docs(media): close the media-folders spec`
- `8cf14609` — `docs(media): close the scalable-digital-download spec`
- `c54139c4` — `docs(provisioning): close the 02 ticket as superseded`
- `176026f9` — `docs(provisioning): close the 08 ticket as superseded`
- `1303477f` — `docs(local-storage): close the 01 ticket`

The five epics carry a dated `## Comments` entry and `Status: done`. `provisioning/02` and
`provisioning/08` are closed as `wontfix` and marked superseded, with pointers to the tickets that
delivered their scope. `storage-location/15` was already done: its 2026-12-02 comment records the
purge, the 726 legacy originals the purge did not delete and the manual dashboard deletion that
left the provider list at `remaining: 0`, the token removal and the smoke test; the purge-exactness
box stays unboxed and the owner accepted the deviation here. `storage-location/09` (`798a3a38`)
and `media-library-ux/01` (`d799a8f7`) record why their unrun box was not run; 09's reason was
refreshed on 2026-12-03 because the sweep now exists and ran in 11/15, but the box stays unboxed
because this ticket did not run it.

`local-storage-completion/01` is done. Its comment records the restore drill
(`storage-operations-closure/03`: 12,134 files restored, audit 742/742 local, 12,134 objects,
0 missing/orphaned/unresolved, address check 742/742, a restored original served `200 image/jpeg`,
4m28s) and the runbook section (§4bis.4–§4bis.6bis and appendix E). The upload-survives-redeploy
box stays unboxed: no dedicated upload-then-redeploy run is recorded, and the gap is named in the
ticket. This is a third done ticket with an unboxed acceptance check; the owner chose to close it
with the gap named rather than keep it open.

A review pass on 2026-12-03 corrected the provisioning status to the tracker's `wontfix` role, added
the exact suite counts to each closure, and refreshed the `storage-location/09` reason. Those
changes are in the follow-up review commit.

Verification on this final commit:

- `npm run check:doc-citations`: 99 docs, 0 broken citations.
- `npm run lint`: 0 errors (247 pre-existing warnings).
- `npm run typecheck`: clean.
- `npm run test:run`: 305 files, 2728 tests passed.
- No browser probe: the work is documentation and tracker state only.
