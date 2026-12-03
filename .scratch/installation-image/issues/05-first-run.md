# 05: First run

**What to build:** On a fresh Installation, an operator opens the site, records its name and
canonical URL, creates the first backoffice user and lands in the backoffice. The step is
guarded by a secret, creates the user through Better Auth, assigns the admin role, and refuses
every later attempt. Public sign-up is closed on both auth configurations; invitations remain
the only other way in.

**Blocked by:** 03 (The compose contract), 04 (The canonical URL and the captcha site key come
from the server at render).

**Status:** ready-for-agent

**Production:** Existing admins and sessions are unaffected. Closing sign-up is the intended
behaviour change and is reversible. The first-run step is additive.

- [ ] With a wrong or missing secret the step returns 401 and creates nothing.
- [ ] A correct call creates an active admin, records the canonical URL and leaves the user signed in.
- [ ] A second attempt is refused and no second admin is created.
- [ ] Public sign-up through the auth API is refused, while accepting an invitation still works end to end.
- [ ] The invitation gate in the auth hooks is correct; as written it appears to cancel creation when a pending invitation exists, which is the opposite of the intent.
- [ ] The canonical URL is read-only in the backoffice, with a note that the domain is managed by the Host.
