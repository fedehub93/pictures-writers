# 05: First run

**What to build:** On a fresh Installation, an operator opens the site, records its name and
canonical URL, creates the first backoffice user and lands in the backoffice. The step is
guarded by a secret, creates the user through Better Auth, assigns the admin role, and refuses
every later attempt. Public sign-up is closed on both auth configurations; invitations remain
the only other way in.

**Blocked by:** 03 (The compose contract), 04 (The canonical URL and the captcha site key come
from the server at render).

**Status:** done

**Production:** Existing admins and sessions are unaffected. Closing sign-up is the intended
behaviour change and is reversible. The first-run step is additive.

- [x] With a wrong or missing secret the step returns 401 and creates nothing.
- [x] A correct call creates an active admin, records the canonical URL and leaves the user signed in.
- [x] A second attempt is refused and no second admin is created.
- [x] Public sign-up through the auth API is refused, while accepting an invitation still works end to end.
- [x] The invitation gate in the auth hooks is correct; as written it appears to cancel creation when a pending invitation exists, which is the opposite of the intent.
- [x] The canonical URL is read-only in the backoffice, with a note that the domain is managed by the Host.

## Comments

**2026-12-04 - `7befc749`**

`POST /api/bootstrap/` and the browser page at `/first-run/` create the first administrator
through `auth.api.signUpEmail`, assign the system `ADMIN` role, mark the account active and
verified, record the site name and canonical URL, sign the operator in, and revalidate the
neutral build-time pages with the layout scope (`revalidateContent("all")`; the route test
asserts the layout scope and sitemap, which the spike shows also refreshes `robots` and `llms`).
The handler is
guarded by `BOOTSTRAP_SECRET` and serialised with an advisory lock, so two overlapping calls
cannot create two administrators. Refusal is judged by the existence of an active administrator
with the management permissions, not by a flag.

Public sign-up is closed in both auth configurations by a `user.create.before` database hook
that admits creation only inside `withTrustedUserCreation`. The invitation route and the first
run are the only callers that set that scope; a direct `POST /api/auth/sign-up/email` (or a
direct `auth.api.signUpEmail`) creates nothing, even with a pending invitation. The invitation
acceptance still completes end to end. `emailAndPassword.disableSignUp` is deliberately not set:
Better Auth applies it to every caller, including those two server-side flows.

The canonical URL is read-only in General settings, with the note that the domain is managed by
the Host. `PATCH /api/settings` refuses any write once the URL is recorded; an Installation that
already has an administrator but no URL keeps the one completion path, recording the origin
`BETTER_AUTH_URL` names. `BOOTSTRAP_SECRET` is added to the compose contract and its
`installation.env.example`; the image CI sets a placeholder.

The first run depends on sign-up working on a fresh database. Better Auth's account schema does
not know the required `Account.issuer` column, so it is declared as an additional field with a
default in both auth configurations (no migration). ADR-0050 records the first-run decision.

Verification:

- `npm run lint` — 0 errors, 247 pre-existing warnings.
- `npm run typecheck` — pass.
- `npm run test:run` — 310 files, 2,749 tests passed.
- `npm run build:agent` — production build succeeded; `/api/bootstrap` and `/first-run` are
  dynamic routes.
- `npm run check:doc-citations` — 104 docs, 0 broken citations.
- Browser probe against the agent environment, `/admin/settings/main/`: the canonical URL input
  was found, `readOnly: true`, and the page carried the "domain is managed by the Host" and
  "Recorded once by the first run" notes.
- The `issuer` prerequisite landed separately as `64449b73`.
