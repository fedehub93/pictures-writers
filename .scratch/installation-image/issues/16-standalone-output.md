# 16: Standalone output

**What to build:** The image ships the standalone server instead of a full application tree,
reducing its size and cold start. It is safe only once production already runs the image, because
`next start` stops being usable with standalone output.

**Blocked by:** 14 (Production runs the image).

**Status:** ready-for-agent

**Production:** None; a packaging change verified by the same container test.

- [ ] The image starts with the standalone server and passes the container test.
- [ ] Image size and cold start are recorded against the previous image.
- [ ] The start script and the deployment documentation are updated.
