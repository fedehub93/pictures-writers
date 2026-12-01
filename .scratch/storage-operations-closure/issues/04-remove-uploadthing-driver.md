# 04: Remove the UploadThing driver and the legacy provider grammar

**What to build:** The product no longer offers or recognises the provider. One change deletes the UploadThing storage driver, its dependency, the environment value that selected it, the build-time rewrite of legacy asset addresses, the provider host grammar and the loader's legacy branch. The storage seam stays with one implementation and one contract suite. A stored file whose record names the removed driver is reported by the audit as unknown rather than resolved.

**Blocked by:** `storage-location/15` (the purge uses the driver to delete the objects, and the token leaves the environment there)

**Status:** ready-for-agent

- [ ] The driver list has one entry, and the settings contract refuses any other value.
- [ ] The provider dependency, the environment value and the provider host grammar are gone from the repository.
- [ ] A legacy asset address answers the delivery route's 404 instead of redirecting to the provider.
- [ ] The storage contract suite runs once, against the remaining driver, and passes.
- [ ] The guard that forbids provider references in user paths fails if the provider reappears.
- [ ] The rendition-token debt is closed by removal: with no remote row possible, the token never encodes a provider address, and the debt entry says so.
- [ ] The audit reports a stored file that names the removed driver as unknown rather than crashing on it.
