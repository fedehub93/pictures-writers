# Closing the media storage move

**Status:** ready-for-agent

## Problem Statement

The Installation has moved its library to local disk: 730 Media, 387,748,620 bytes and 12,026
objects are accounted for on the volume, the address sweep reports no residual, and the audit
reports no missing or orphaned object. Everything the library does — upload, replace, serve,
delete, count — now runs without the provider.

What keeps this from being finished is not the library. It is everything around it:

- the volume has one copy, on the same VPS, so a lost server loses the library and the recovery
  point is a day old;
- no command proves that every stored file answers on its canonical address for a visitor; the
  purge gate asks for that evidence and the sweep only proves the database, not the delivery;
- the provider is still present in the code, in the environment and in the address grammar, so
  the product carries a dependency that this Installation no longer uses and every Installation
  still has to configure;
- the storage-driver choice has no reachable control: it left the media library and no Settings
  page offers it, so the only way to change it is an API call;
- the docs and the tracker describe a state that no longer exists — a mixed library, a driver
  selector in the library, a CDN delivery model, a bucket, and five media epics left open with
  every one of their tickets done;
- two small defects remain in the media surface: an alt-text change does not reach published
  content, and the picker still calls a Media an "asset".

The owner wants the move closed with evidence, not with "it seems to work": one copy that
survives the server, one command that proves delivery, the provider gone from the code, the
docs telling the truth, and the tracker holding only real work.

## Solution

Finish the move in the order that keeps a fallback until the last irreversible step, then remove
what is no longer used.

1. **Off-site first.** A nightly archive of the storage root is copied outside the VPS, with a
   documented retention, and the first archive is inspected. Only then is the provider purged.
2. **Evidence, not assumption.** A read-only command requests the canonical address of every
   stored file and exits non-zero naming the first failure. It gates the purge and every future
   restore.
3. **Rehearsed recovery.** The archive is restored into a scratch environment, the command and the
   audit pass, and a restored file is served through its canonical address.
4. **Purge, verify, remove the token.** After the grace window the provider copies are deleted, the
   provider resolves none of them, the token leaves the environment, and every surface that holds
   a file is checked.
5. **Remove the provider from the product.** The UploadThing storage driver, its dependency, the
   environment value and the legacy provider address grammar leave the code. The storage seam
   remains, with one tested implementation, as the map for the next driver.
6. **Say where things are.** Settings shows the active storage driver, the local root, the quota,
   the reserve and a pointer to the audit. The selector returns when a second driver exists.
7. **Tell the truth.** ADR-0026 gets a dated revision for the post-purge delivery model; the docs,
   the runbook and the glossary stop describing a provider the product no longer offers; the
   tracker holds only work that is actually open.

## User Stories

1. As an operator, I want a nightly copy of the media root outside the VPS, so that losing the
   server does not lose the library.
2. As an operator, I want the off-site copy to exist before the provider purge, so that the
   irreversible step never leaves a single copy of the bytes.
3. As an operator, I want a documented retention for the off-site copy, so that its cost stays
   predictable and its age is known.
4. As an operator, I want a step-by-step guide for configuring the copy on the host and in
   Coolify, so that a second person can reproduce it without the author.
5. As an operator, I want the copy credentials to live outside the application environment, so
   that the app container never holds a backup key.
6. As an operator, I want a read-only command that requests the canonical address of every stored
   file, so that "every page answers" is measured rather than assumed.
7. As an operator, I want that command to exit non-zero and name the offending file, so that it
   can gate a purge, a restore or a deploy.
8. As an operator, I want to run the command after a restore and have it pass, so that a restore
   is proven rather than attempted.
9. As an owner, I want the restore rehearsed in a scratch environment, so that the recovery time
   and the recovery steps are known before they are needed.
10. As an owner, I want the provider objects purged only after the grace window, so that a mistake
    found late is still recoverable from the provider.
11. As an owner, I want the provider token removed and every surface checked afterwards, so that
    nothing silently keeps calling the provider.
12. As a developer, I want the UploadThing driver deleted once no Installation uses it, so that
    the code holds no provider the product does not offer.
13. As a developer, I want the legacy provider address grammar deleted with the driver, so that
    delivery has one shape and one set of tests.
14. As a developer, I want the storage seam to keep a tested contract after the removal, so that
    the next driver plugs into something already proven.
15. As a visitor, I want a superseded post version that still cites a purged provider address to
    answer 404, so that it never exposes a redirect to a deleted object.
16. As an owner, I want Settings to show the active storage driver read-only, so that I can see
    where new files go without a hidden API call.
17. As an owner, I want the quota and the public-origin reserve to stay in the same storage
    section, so that storage configuration is one place.
18. As an owner, I want the storage section to point at the audit command, so that I know how to
    verify the library's health.
19. As an owner, I want the driver selector to return only when a second driver exists, so that
    no control offers a choice that is not a choice.
20. As an editor, I want an alt-text change to appear on published content without waiting for a
    cache, so that correcting a description is immediate.
21. As an editor, I want the picker to call a Media a Media, so that the tool uses the product's
    own word.
22. As a reader of the docs, I want the ADR to describe the delivery model that is running, so
    that I do not look for a CDN that is not there.
23. As a reader of the docs, I want the library described as unmixed today and mixed as a legal
    state of the software, so that I know what this Installation actually is.
24. As a reader of the docs, I want the runbook to name the real place where the driver is chosen,
    so that I do not look for a control that was removed.
25. As a reader of the docs, I want the glossary to define storage terms without a bucket the
    product does not use, so that the vocabulary matches the code.
26. As a reader of the docs, I want the self-hosting entry points to stop saying that media needs
    no migration, so that the transition record is not contradicted by the introduction.
27. As a maintainer, I want the finished media epics closed in the tracker, so that an open status
    always means open work.
28. As a maintainer, I want the two execution tickets closed with their evidence, so that the move
    has a record a future reader can follow.
29. As a maintainer, I want the paused provisioning tickets marked superseded, so that no agent
    picks up work that is already done.
30. As a maintainer, I want the acceptance checks of the self-hosting test plan to be ticked only
    after they ran, so that the checklist keeps its meaning.
31. As an operator of a fresh Installation, I want no provider account needed to run the product,
    so that installation stays self-contained.
32. As a future driver author, I want the "adding a driver" recipe to survive the removal, so that
    the seam stays the map for the next provider.

## Implementation Decisions

**Safety order.** The sequence is fixed: evidence command, database dump and volume snapshot,
off-site copy configured with its first archive inspected, purge after the grace window,
verification and token removal, smoke test, restore drill, provider account deletion. The purge
never runs before the off-site copy exists, because after the purge the provider stops being a
fallback.

**Safety order, revised 2026-11-30.** The restore drill may run before the purge. It reads the
archive and the dump, and the purge deletes only the provider copies: the evidence is the same
either way, and running it while the provider still serves keeps a fallback if the restore fails.
It ran on 2026-11-30, before the purge.

**Off-site copy.** A nightly archive of the storage root to object storage, with a retention
window of thirty days and versioning or a lifecycle rule rather than a hand-rolled rotation. R2 is
the chosen target: free egress and a free tier that covers the current library by a wide margin.
The copy is configured on the host, not in the application container: its credentials never enter
the application environment and never enter the repository. The guide covers the Coolify side —
where the volume is declared, how to verify the mount, and how to run the first archive — and the
host side — scheduling, log destination and a failed-run signal.

**Address check.** A read-only command iterates the stored-file records, requests each canonical
address, counts successes and failures, names the first failing file and exits non-zero on any
failure. It is the same command before the purge, after a restore and after any future delivery
change. It does not mutate anything and does not need the database to be the source of truth for
the bytes: it asks the site.

**Provider removal.** One change deletes the UploadThing storage driver, its dependency, the
environment value that selected it, the build-time rewrite of legacy asset addresses, the provider
host grammar and the loader's legacy branch. It runs after the purge, because the purge uses the
driver to delete the objects. The storage seam stays: one driver name, one implementation, and the
contract test parameterised from the driver list so it degrades to a single run instead of being
deleted. The `?mt=` token debt closes by removal rather than by a fix: with no remote row possible,
the token can never encode a provider address.

**Hosted or local.** The driver remains a per-Installation fact recorded on each stored file, so a
library written by another driver still delivers through the address of its own record. Removing
the provider removes the way to write such a record, not the shape of the model.

**Settings.** The general Settings page gains a storage section: the active driver read-only, the
local root, the quota, the public-origin reserve and a pointer to the audit. The self-saving
selector component stops being used and is deleted with the driver, since a selector with one
option is not a choice. The selector returns with a second driver — an object-storage driver or the
provider as an Integration — and that work is a separate spec.

**Correctness fixes.** An alt-text update revalidates published content through the same path every
other content update uses. The picker copy says Media.

**Documentation.** ADR-0026 receives a dated revision that states the delivery model now running:
bytes are streamed by the application route from the local volume, the provider is gone, and the
rendition manifest is canonical. The docs describe the library as unmixed in this Installation and
mixed as a legal state of the software. The runbook names the Settings page as the place where the
driver is read, not a selector that no longer exists. The glossary loses "bucket" and the
"until the column is dropped" caveat. The provider troubleshooting section that describes a browser
upload path is replaced by the local driver's own failure modes. Marketing stops budgeting a
provider the product no longer uses. The Vercel deployment remnant leaves the repository.

**Tracker.** The five media epics and the adjacent download epic move to done. The two done tickets
with an unrun acceptance box record why the box was not run, and the box stays unboxed unless the
check actually runs. The two paused provisioning tickets are marked superseded with a pointer to
the tickets that delivered their scope. The two execution tickets — the volume, backup and restore
one and the production migration one — are closed by the closure ticket with the evidence the
operator reports, after their own human steps ran.

## Testing Decisions

Good tests here assert what a client or an operator observes, not how the module is arranged. The
seams below already exist; no new seam is introduced.

- **Address check** — verified at the delivery route: a stored file answers with a success status
  and its content type, a missing one fails, and the command's exit code follows. Prior art: the
  delivery route tests.
- **Driver removal** — verified at the storage contract, which runs the same behaviour suite for
  every driver in the list and therefore shrinks to one run; and at the guard that forbids provider
  references in any user path. Prior art: the storage contract test and the provider guard test.
- **Settings storage section** — verified at the settings contract (an unavailable driver is
  refused, the stored one is accepted) and by rendering the section with the active driver. Prior
  art: the settings validation tests and the component tests of the media panels.
- **Alt-text revalidation** — verified at the media service, as other update paths assert the
  content revalidation call. Prior art: the media service tests.
- **Documentation** — verified by the doc-citation command and by the commands the docs name; a doc
  that cites a removed path fails the build.
- **Recovery** — verified by the address check and the audit after a restore, not by a new test.
  The drill result is recorded in the ticket that owns it.

## Out of Scope

- An object-storage driver (S3/R2) for media delivery. The seam must allow it; implementing it is a
  separate spec.
- UploadThing as an Installation Integration, with its credential in the encrypted Integration row.
  That is the path by which the provider returns, and it is a separate spec.
- A per-Media move action, a storage filter in the library, a file manager beyond what exists, drag
  and drop, a lightbox.
- Video posters and durations, content-addressed deduplication, serving bytes from a reverse proxy
  or a CDN, garbage collection of archived Media, quota grandfathering, disk-free alerting.
- Rewriting the provider addresses still cited by superseded post versions and by already-sent
  email HTML. After the purge these are dead and are accepted as such; they answer 404.
- Deleting the provider account. It is an operational step after the restore drill, not code.
- Purging before the off-site copy is verified.

## Further Notes

- The move's verified state on 2026-11-24: 730 files on the local driver, 12,026 objects
  accounted and on disk, zero missing, zero orphaned, zero unresolved, 387,748,620 bytes.
- The seven-day grace window opened with the re-home on 2026-11-24 and the owner decided to purge
  on 2026-12-01.
- The two execution tickets stay where they are, in their own specs, and remain the record of the
  human steps: the production migration ticket owns the purge and the token, the volume ticket owns
  the upload-survives-redeploy check and the restore drill. This spec does not renumber or rewrite
  them; its closure ticket ticks them with the reported evidence.
- The command introduced here is the first permanent consumer of the delivery route as a health
  signal; a future delivery change should run it as part of its own acceptance.
