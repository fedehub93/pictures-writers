# 13: reCAPTCHA's keys move into an Integration

**What to build:** The reCAPTCHA site key and secret key become an Integration provider, so the
keys belong to the Installation and are edited from its backoffice, as ADR-0023 requires. The
form helper keeps receiving the site key resolved at render; which forms ask for a captcha does
not change.

**Blocked by:** 04 (The canonical URL and the captcha site key come from the server at render).

**Status:** ready-for-agent

**Production:** Seed the Integration before the deploy that removes the environment reads, and
verify a form submission on a staging copy. Undo by restoring the previous deploy and the
environment values.

- [ ] reCAPTCHA appears in the backoffice with its own form and the not-configured, disabled and ready states.
- [ ] The secret key is stored encrypted; the site key is configuration.
- [ ] Form submissions behave exactly as before, including when the Integration is absent.
- [ ] No reCAPTCHA value is read from the environment.
