# The first run is a guarded one-time Bootstrap

**Status**: accepted

A new Installation must reach a working backoffice without SQL and without a terminal, while a
freshly created site must not be open to the public. The first administrator cannot be inserted
from outside the application: Better Auth owns password hashing, the credential account row and
the session, and writing those by hand would duplicate that policy.

The first run is therefore a guarded server-side flow, not a seed. `POST /api/bootstrap/` and the
browser page at `/first-run/` create the first user through `auth.api.signUpEmail`, assign the
system administrator role, mark the account active and verified, record the site name and
canonical URL, and leave the operator signed in. The call is authenticated by
`BOOTSTRAP_SECRET`; it refuses to run when an active administrator already exists. Refusal is
judged by that row, not by a flag that can be reset: deleting or demoting the administrator is
the only way to reopen the flow, and both are deliberate, audited actions.

Public sign-up is closed in both auth configurations. A database hook admits user creation only
inside `withTrustedUserCreation`, which wraps the two flows that have their own authorisation:
accepting an invitation and the first run. `emailAndPassword.disableSignUp` is deliberately not
used, because Better Auth applies it to every caller, including those two. The canonical URL the
first run records must equal `BETTER_AUTH_URL` and is read-only in the backoffice afterwards: the
domain is managed by the Host.

Consequences:

- Invitations remain the only other way into a backoffice. A direct call to
  `/api/auth/sign-up/email` creates nothing.
- Existing installations and sessions are unaffected; the change is additive except that public
  sign-up closes, which is the intended behaviour change.
- The two auth configurations (`src/lib/auth.ts` and `src/shared/lib/auth.ts`) must keep the same
  hook; a test exercises both, because the contract is that they never disagree.
- The first run depends on Better Auth writing a credential account. The Prisma schema requires
  `Account.issuer`, which Better Auth's account schema does not know about, so it is declared as
  an additional field with a default rather than added as a migration.
- `BOOTSTRAP_SECRET` joins the environment values that boot an Installation. The secret is not
  spent; the administrator row is what closes the step.

## Considered options

- **`disableSignUp: true` alone**: the obvious switch, but it closes `signUpEmail` for every
  caller, and the invitation acceptance and the first run use that same API. Rejected in favour
  of a database hook that can tell the two trusted server-side flows from a public request.
- **Insert the first user with SQL or a CLI command**: no HTTP surface and no secret, but it
  bypasses Better Auth's hashing and account policy, needs a database credential on the Host, and
  reproduces exactly the terminal step this block exists to remove. Rejected.
- **Bootstrap by creating an invitation first**: reuses the invitation path, but `Invitation`
  requires a creator user, which does not exist yet. A nullable creator would be a schema change
  with no purpose beyond the first run. Rejected.
- **A "bootstrapped" flag in settings**: simpler to read and reset, but the spec requires refusal
  to survive a reset. The active administrator is the durable fact. Rejected.

## Links

- Refines [0036](./0036-one-image-runtime-configuration.md): the canonical URL and the user
  creation arrive at runtime, and Bootstrap refreshes the neutral build-time pages.
- Uses the stack from [0049](./0049-compose-file-is-the-installation-contract.md); the
  `BOOTSTRAP_SECRET` is one of the compose contract's environment values.
- The ticket and its acceptance checklist:
  `.scratch/installation-image/issues/05-first-run.md`.
