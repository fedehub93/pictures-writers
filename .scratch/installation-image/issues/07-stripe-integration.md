# 07: Stripe as an Integration, and a checkout that completes

**This ticket is a pointer.** The work is specified in
`.scratch/stripe-integration/spec.md`, which supersedes the acceptance checklist that used to
live here. Execution is tracked in four tickets under `.scratch/stripe-integration/issues/`:
provider and form, hosted checkout and degradation, webhook and idempotency, cutover and
documentation.

**Blocked by:** 04 (The canonical URL and the captcha site key come from the server at render).

**Status:** done

**Production:** Seed the Stripe values in the Integration before the deploy that removes the
environment reads, and verify checkout on a staging copy first. The ordered cutover and the
rollback are in the Stripe spec.

## Comments

**2026-12-11 — closed as a pointer.** The work is specified in
`.scratch/stripe-integration/spec.md` and tracked in its four tickets: 01 (provider and form),
02 (hosted checkout and degradation) and 03 (webhook and idempotency) are done; 04 (cutover and
documentation) is done with the operator cutover pending. The staging verification and the
environment removal are deferred to the second Installation (ticket 12), whose checkout check
exercises the same path.

## Why the body moved

Stripe is the last provider in the programme and the only one that touches money. The other
providers (Resend, GTM, Iubenda) each have their own spec; the ticket that used to be here was
carrying the actions without the decisions — confirmation page, webhook idempotency, client
lifecycle, dead embedded flow, documentation removal — that belong in a spec.
