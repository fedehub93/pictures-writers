# 06: Media content and copy corrections

**What to build:** An alt-text change reaches published content without waiting for a cache, and the picker calls a Media a Media.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Changing a Media's alt text revalidates the content that uses it, through the path every other content update uses.
- [ ] A test at the media service seam asserts the content revalidation call on an alt-text update.
- [ ] The picker and the copy in its surface say Media; no "asset" remains there.
- [ ] In the agent environment, published output reflects the new alt text immediately after the edit.
