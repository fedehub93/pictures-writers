# 04: The canonical URL and the captcha site key come from the server at render

**What to build:** Every per-Installation value the browser needs is resolved on the server
during render. The canonical URL comes from Installation settings; browser code uses relative
URLs so the tRPC and auth clients work on any domain. The captcha site key stops being inlined
at build and reaches the form helper as a prop. A guard test fails when a per-Installation
public environment variable reappears.

**Blocked by:** None (can start immediately).

**Production:** The canonical URL must already be recorded in production's settings before this
deploys; if it is empty, absolute links in emails and checkouts break. Undo by reverting the
deploy.

- [ ] No per-Installation value is read from a public environment variable, and the guard test proves it.
- [ ] Password-reset emails, email links, checkout return URLs and the media address check use the recorded canonical URL.
- [ ] The captcha site key is resolved on the server and passed to the form helper; a missing value degrades, never throws. The same prop path is what the shop will use later.
- [ ] Settings reads are memoised per request; they are called several times per render today and the cold render must not pay for it.
- [ ] Two domains served by the same build emit their own absolute URLs.
