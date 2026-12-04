# 14: Production runs the image

**What to build:** The production Installation stops building from source and runs the published
image through the compose file. The previous application stays stopped for a week as rollback,
and the cutover is documented with the exact commands.

**Blocked by:** 02 (A release image that starts), 03 (The compose contract), 04 (The canonical URL
and the captcha site key come from the server at render), 12 (A second Installation, ready for a
customer), 13 (reCAPTCHA's keys move into an Integration).

**Status:** ready-for-agent

**Production:** This is the cutover. The deployment moves from the build pack to the image, the
database is unchanged, a revalidate-all follows the switch, and rollback is re-enabling the
previous application.

- [ ] Production serves from the image tag, with the same content before and after the switch.
- [ ] A revalidate-all after the switch replaces the neutral home page.
- [ ] Rollback to the previous application is executed once as a drill.
- [ ] The runbook records the switch, the verification and the rollback.
