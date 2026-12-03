# 07: Reconcile the docs with the post-purge state

**What to build:** The documentation describes what runs: one delivery path from the local volume, one driver, no provider, and a library that is unmixed in this Installation while a mixed library remains a legal state of the software. Dead provider material and the deployment remnant leave the repository.

**Blocked by:** 04, 05

**Status:** done

- [x] ADR-0026 carries a dated revision stating that bytes stream from the local volume through the application route, that the provider is gone, and that the rendition manifest is canonical; the present-tense CDN paragraph no longer contradicts it.
- [x] The media documentation describes this library as unmixed, a mixed library as a legal state, and the driver as read in Settings with no selector.
- [x] The operations runbook names the Settings page as the place where the active driver is read, with no removed control.
- [x] The glossary drops "bucket" and the dropped-column caveat, and defines the storage driver as the seam with one implementation today.
- [x] The troubleshooting section that describes a browser upload to the provider is replaced by the local driver's failure modes.
- [x] The self-hosting entry points stop saying that media needs no migration.
- [x] The marketing plan no longer budgets the provider as a recurring cost.
- [x] The image configuration comment describes local delivery, and the Vercel remnant is deleted.
- [x] The "adding a driver" recipe survives as the map for the next driver.
- [x] `npm run check:doc-citations` passes and no document cites a removed path.

## Comments

**2026-12-02** — Closed by `e3580996`.

ADR-0026 keeps its accepted body as a historical record and gains an editorial callout plus a
dated revision (`2026-12`): bytes are streamed by `GET /media/<key>` (and `/files/<key>`) from the
local volume, the provider and its `302` hop are gone, the rendition manifest is canonical, and
the seam remains with one implementation. The ADR index records the new revision.

`docs/media.md` now calls this library unmixed and a mixed library a legal state of the software,
states that the driver is read-only in **Admin → Settings → General → Storage** with no selector,
and reconciles delivery, key grammar, the address sweep, checksum repair, re-home, purge, the audit
and the address check with the one local driver. The "adding a driver" recipe survives and gains
the delivery-branch step. The glossary drops the media bucket and the dropped-column caveat,
defines the storage driver as the seam with one implementation today, and removes the Relink and
Adoption entries of the retired command. The troubleshooting chapter replaces the provider upload
section with the local driver's failure modes. The self-hosting entry points, deployment guide,
environment reference, backup appendix, runbook and marketing plan stop describing a provider, a
selector, a CDN delivery or a provider cost. Historical runs stay as records: the ticked checks in
`07-test-e-verifica.md` were restored rather than rewritten. The untracked `.vercel/` remnant was
deleted; the image configuration comment was already local (`326fd0a7`).

Verification on this commit:

- `npm run check:doc-citations`: 99 docs, 0 broken citations.
- `npm run lint`: 0 errors.
- `npm run typecheck`: clean.
- `npx vitest run`: 305 files, 2728 tests passed.
