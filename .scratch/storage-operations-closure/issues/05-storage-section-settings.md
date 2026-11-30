# 05: Storage section in Settings

**What to build:** The general Settings page shows the storage state: the active driver read-only, the local root, the quota, the public-origin reserve and a pointer to the audit. No control offers a driver choice, because only one driver exists. The orphaned self-saving selector is deleted.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] The page shows the active driver and the local root as values, with no selector and no save action for them.
- [ ] Quota and reserve keep their current validation and save path, in the same section.
- [ ] The section names the audit command and states when to run it.
- [ ] No component offers a driver choice; the orphan selector is gone from the repository.
- [ ] The settings contract still refuses a driver the product no longer offers.
- [ ] A render test covers the section with the stored driver.
