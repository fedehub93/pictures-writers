# 07: Reconcile the docs with the post-purge state

**What to build:** The documentation describes what runs: one delivery path from the local volume, one driver, no provider, and a library that is unmixed in this Installation while a mixed library remains a legal state of the software. Dead provider material and the deployment remnant leave the repository.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [ ] ADR-0026 carries a dated revision stating that bytes stream from the local volume through the application route, that the provider is gone, and that the rendition manifest is canonical; the present-tense CDN paragraph no longer contradicts it.
- [ ] The media documentation describes this library as unmixed, a mixed library as a legal state, and the driver as read in Settings with no selector.
- [ ] The operations runbook names the Settings page as the place where the active driver is read, with no removed control.
- [ ] The glossary drops "bucket" and the dropped-column caveat, and defines the storage driver as the seam with one implementation today.
- [ ] The troubleshooting section that describes a browser upload to the provider is replaced by the local driver's failure modes.
- [ ] The self-hosting entry points stop saying that media needs no migration.
- [ ] The marketing plan no longer budgets the provider as a recurring cost.
- [ ] The image configuration comment describes local delivery, and the Vercel remnant is deleted.
- [ ] The "adding a driver" recipe survives as the map for the next driver.
- [ ] `npm run check:doc-citations` passes and no document cites a removed path.
