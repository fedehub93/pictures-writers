# Stripe as an Integration, and a checkout that completes

**Status:** `ready-for-agent`

## Problem Statement

Stripe is the last per-Installation payment value that still lives in the environment. The
publishable key is inlined into the client bundle at build time, while the secret key and the
webhook secret are read at runtime. As a result:

- Two Installations built from the same image cannot sell through different Stripe accounts.
- Changing the publishable key needs a rebuild, and rotating a secret needs a deploy, even
  though every other provider is edited from the backoffice.
- The shop is half-wired. The Stripe client is constructed at module load, there are two
  checkout flows (a hosted one and an embedded one) and the embedded one is dead code: its page
  renders nothing and its client expects a response the hosted endpoint does not send. The
  success and error pages are empty components, so a completed purchase lands on a blank screen.
- The webhook creates a `Purchase` on every delivery. Stripe retries, so one payment can be
  recorded twice and send the confirmation email twice.
- When Stripe is absent or incomplete, the product page still offers a buy action that fails at
  the first request.

This contradicts ADR 0023 (the Integration row is the only credential source) and ADR 0036
(per-Installation values arrive at runtime). Stripe is deliberately the last provider in the
programme because a mistake here stops sales.

## Solution

Make Stripe a provider inside the Integrations module, like GTM, Iubenda and Resend. The
publishable key is non-secret configuration; the secret key and the webhook secret are stored,
write-only secrets. The shop resolves them at request time, the webhook verifies with the stored
secret, and the hosted single-product checkout completes on a confirmation page.

Only the hosted flow remains. The embedded route, its page and the unused buy modal are removed.
The buy action is rendered only when Stripe is enabled and complete; otherwise the product page
still renders and shows a short explanation instead of a button that fails. A completed checkout
is recorded exactly once, and the confirmation email follows that single record. No environment
fallback, no Order linkage.

## User Stories

1. As an admin, I want to see Stripe among the site's integrations, so that I know where the
   payment provider is configured.
2. As an admin, I want a Stripe form with the publishable key in configuration and the secret key
   and webhook secret as write-only fields, so that I never put a secret in a public place.
3. As an admin, I want the form to validate the shape of each key, so that a typo is caught
   before it reaches a customer.
4. As an admin, I want to enable Stripe only when the publishable key, the secret key and the
   webhook secret are all present, so that "enabled" means "the checkout can actually run".
5. As an admin, I want to edit the publishable key from the backoffice without a rebuild, so that
   switching from test to live keys is a save, not a deploy.
6. As an admin, I want to rotate the secret key or the webhook secret from the backoffice, so
   that a leaked credential is one save away from being replaced.
7. As an admin, I want an empty secret field on edit to keep the current secret, so that I can
   change the publishable key without retyping the others.
8. As an admin, I want to disable Stripe in one click, so that the shop stops selling without a
   deploy.
9. As an admin, I want an Integration change to reach the public site on the next request, so
   that enabling or disabling does not wait for cache expiry.
10. As an admin with read-only integration access, I want to see the Stripe configuration and its
    ready state without being able to change them, so that permissions stay meaningful.
11. As an admin, I want every Stripe configuration change audited, so that I can see who changed
    what and when, without exposing secret values.
12. As a visitor, I want the buy action to appear only when the shop can take a payment, so that
    I never click a button that fails.
13. As a visitor, I want the product page to keep rendering when Stripe is absent, disabled or
    incomplete, so that a missing provider never takes the shop down.
14. As a visitor, I want a clear explanation instead of the buy action when online purchase is
    unavailable, so that I know it is not my connection.
15. As a customer, I want to pay on Stripe's hosted checkout page, so that card data never
    touches the site.
16. As a customer, I want to return to a confirmation page after paying, so that I know the
    purchase went through instead of seeing a blank screen.
17. As a customer, I want to return to a usable page after cancelling, so that I can go back and
    try again.
18. As a customer, I want the confirmation email to arrive once, so that a webhook retry does not
    spam me.
19. As an operator, I want a payment recorded exactly once even when Stripe retries the webhook,
    so that purchases and revenue are not double-counted.
20. As an operator, I want the webhook to reject an invalid signature with a 4xx, so that forged
    events never create a purchase.
21. As an operator, I want a webhook received while Stripe is not configured to answer with a
    retryable error and a log line, so that fixing the integration lets Stripe deliver again.
22. As an operator, I want a documented cutover order (seed the Integration, deploy, verify on a
    staging copy, then remove the environment values), so that production never sells with an
    unverified configuration.
23. As an operator, I want the previous deploy to be the rollback, so that a bad release costs
    minutes rather than a rebuild.
24. As an operator of a second Installation, I want the Stripe keys to come from my database, so
    that the shared image sells through my account.
25. As a developer, I want one server-only way to obtain a Stripe client, so that no route reads
    a key from the environment.
26. As a developer, I want the public read of the Stripe Integration to stay fail-open, so that
    the product page degrades instead of throwing.
27. As a developer, I want the credential read to stay fail-loud, so that an incomplete
    integration is an explicit error rather than a silent empty key.
28. As a developer, I want the publishable key stored as configuration rather than a public
    environment variable, so that no per-Installation value is baked into the image.
29. As a developer, I want the embedded checkout and the unused buy modal gone, so that there is
    one checkout path to test and maintain.
30. As a developer, I want the webhook idempotency expressed as a uniqueness constraint, so that
    two concurrent deliveries cannot both win.
31. As a security reviewer, I want secret values never returned by any read path, so that the
    backoffice cannot exfiltrate them.
32. As a security reviewer, I want the webhook signature checked against the stored secret, so
    that the endpoint cannot be driven by unsigned requests.
33. As a future maintainer, I want the readiness rule to be identical for the admin and the
    public page, so that what the backoffice calls "ready" is what the shop renders.
34. As the future Control plane, I want the Stripe configuration to be one Integration row, so
    that provisioning is a row, not an environment edit.

## Implementation Decisions

### 1. The `stripe` provider

- Provider key `stripe`, presentation name "Stripe", a description naming the hosted checkout,
  and a provider icon in the same style as the existing ones.
- Non-secret configuration: `publishableKey` — required, trimmed, matching the `pk_test_` /
  `pk_live_` shape, with an error that shows the expected prefix. It must share its test/live mode
  with the secret key: a `pk_live_` with an `sk_test_` (or the reverse) is rejected, so the
  backoffice cannot report "ready" for a mixed account.
- Secrets: `secretKey` (required, `sk_test_` / `sk_live_` / `rk_test_` / `rk_live_`) and
  `webhookSecret` (required, `whsec_`). Both are write-only and never returned.
- No connection test. A read-only Stripe call would prove that the key authenticates, not that
  the checkout completes; the real verification is a test purchase on a staging copy, documented
  in the cutover.
- `affectsPublicSite: true`, so a save or toggle revalidates the public site through the existing
  settings scope.
- No Prisma change for the provider: `Integration.provider` is a plain unique string, as for the
  other providers.

### 2. Readiness is one rule for admin and public rendering

Stripe is the first provider that is both publicly rendered and credential-bearing. The public
configuration read currently passes an empty secret-key list to the descriptor's `isReady`, which
is correct for GTM and Iubenda (no secrets) and irrelevant for Resend (not public), but wrong for
Stripe: an enabled row missing the secret key would still render the buy action.

The public read derives the presence of stored secret keys from the row — a server-only decrypt
whose only output is the key names — and passes those names to `isReady`, exactly as the enable
path does. It does this only for descriptors that declare secret fields: a provider with none
keeps the empty list, so GTM and Iubenda cannot regress because of a decrypt they do not need.
Secret values never leave the resolver. The public read still returns only the non-secret
configuration, or `null`, and still never throws.

The consequence is the intended one: enabled and complete means the buy action renders;
missing, disabled, or incomplete means it does not. No generic CRUD, schema, or admin surface
changes. ADR 0031 and ADR 0023 are amended to say that public readiness includes the presence of
required credentials and that no per-Installation `NEXT_PUBLIC_*` value remains.

### 3. One lazy Stripe client

There is no module-scope Stripe client and no environment read. A server-only accessor resolves
the secret key from the Integration at call time, memoized per request like the other integration
reads, and throws an explicit error when the provider is not configured, disabled, or incomplete.
The build-only environment placeholders that exist solely because the client was constructed at
module load are removed.

The accessor is added by the provider ticket, so the checkout can migrate to it and the webhook to
the credential resolver independently. The old module-scope client stays in place until both routes
have moved: deleting it while either still imports it would break the build, so the final ticket
owns its removal along with the build-time placeholders.

### 4. Hosted checkout only

The hosted single-product flow stays; the embedded surface is deleted: the embedded API route,
the checkout page and its client component, and the unused buy modal. They are unreachable or
broken today and they are the only remaining readers of the inlined publishable key. With that
surface gone, the browser never loads Stripe.js and the publishable key is not sent to any client
component: the hosted redirect needs only the session URL. The key remains required configuration
because the programme models it as the provider's public identifier and because the test/live
consistency check needs it. The client-side Stripe packages lose their last importer and are
removed.

The checkout endpoint keeps its contract and gains explicit failure states:

- 200 with `{ url }` when the Integration is ready and Stripe creates the session;
- 400 for a missing or unknown product, and for a product that is not a live, paid product with a
  positive price — a free or form-based product must not become a zero-price checkout;
- 503 when the Integration is absent, disabled, or incomplete, with one generic body for all
  three states and the reason logged server-side;
- 502 when Stripe itself fails;
- 500 when the canonical URL has not been recorded.

The success URL is the canonical origin plus the confirmation route and
`?session_id={CHECKOUT_SESSION_ID}`; the cancel URL is the canonical origin plus the cancel
route. Pricing, currency, tax and the allowed payment methods are unchanged. The browser shows a
toast on a non-2xx response, or on a success response that carries no URL, instead of silently
doing nothing.

### 5. Degradation is resolved on the server

The product view resolves Stripe availability once, from the public configuration read, and
passes a boolean down to both PAID call-to-action surfaces (the webinar summary and the mobile
bottom bar). When unavailable, both render a short neutral explanation instead of the button.
Nothing is gated on `NEXT_PUBLIC_*`, and the public layout does not depend on Stripe.

### 6. The webhook verifies with the stored secret and records once

- The webhook secret is resolved from the Integration. Absent, disabled, or incomplete produces a
  503 with a structured log line and no purchase; Stripe retries, so fixing the integration is
  enough. The environment is never consulted.
- An invalid signature produces a 400 before any database write.
- Only `checkout.session.completed` is handled; every other event is acknowledged with a 200.
  A completed event without the product metadata is a 400, as today.
- Idempotency is a uniqueness constraint: `Purchase` gains a nullable unique `stripeSessionId`.
  The webhook attempts the insert; a uniqueness violation means the session was already recorded,
  and the response is a 200 with no second row and no second email. The confirmation email is
  sent only after a successful insert. Legacy rows keep a null value, so the migration is
  expand-only and safe for a rolling replacement.
- The email is best-effort after the insert. A send failure is logged and the webhook still
  acknowledges the event: the purchase is the record, and turning a transient email failure into a
  Stripe retry would either duplicate the purchase or lose the email anyway. The cutover's test
  purchase is what proves the normal path.
- Delayed payment methods are out of scope: only the synchronous `checkout.session.completed`
  path is handled.

### 7. Confirmation and cancel pages

The success page reads `session_id` from the query string. It does not call Stripe and does not
read the database: the webhook is the source of truth and may lag the redirect, so the page must
render regardless. It shows a thank-you and says the receipt arrives by email. A missing
`session_id` shows a neutral state, not an error. The cancel page, today an empty component, is
fixed to render with a link back to the product.

### 8. Cutover, environment removal, and documentation

The cutover is ordered and has no environment fallback:

1. In the running Installation, seed the Stripe Integration with the live publishable key, the
   secret key and the webhook secret; verify that it reports ready.
2. Deploy the release that reads them from the database.
3. On a staging copy, complete a test purchase: the session is created, the redirect lands on the
   confirmation page, exactly one `Purchase` is written, the confirmation email arrives once, and
   the Stripe dashboard shows the webhook delivered.
4. Remove `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` from
   the environment and from every document that lists them.

The rollback is the previous deploy with the environment values restored. Between step 2 and a
correct configuration the buy action is hidden, never broken. The Stripe dashboard endpoint does
not change; only the source of the signing secret moves.

The removal reaches the self-hosting environment appendix (table and example), the operations
runbook (variable scope and rotation entries), the Stripe troubleshooting section, the analysis
and deploy documents, the Dockerfile draft appendix, the release-image note that pointed at the old
ticket, the build script's build-only Stripe placeholder, and the guard test's Stripe allowlist. The
documents that describe the shop as "hosted + embedded" are corrected to hosted-only. The guard
must fail on any `NEXT_PUBLIC_*` after this change, with no exceptions.

### 9. Permissions, audit, and the record of a sale

The provider uses the existing `integrations.read` and `integrations.manage` permissions. Create,
update, enable and disable keep producing administrative activity entries whose payload contains
configuration and secret presence, never secret values.

A sale is still a `Purchase`: no link to `Order`, no change to the order system. The legacy
`Purchase` model is the record, and its new nullable session id is only an idempotency key.

## Testing Decisions

A good test asserts externally observable behaviour: which value a read returns for each state of
the row, which HTTP status and body a route produces, which rows exist after a webhook delivery,
and whether the buy action renders. It does not assert the descriptor's private shape, the number
of queries, or Stripe's internals.

**Seam 1 — Integrations module (existing, highest).** The `stripe` provider is registered and
listed; the form's keys validate and normalize; enabling is rejected when the publishable key or
either secret is missing and when the publishable and secret keys are in different modes; the
admin reads never return a secret; the public read returns the publishable key only for an enabled,
complete row and `null` for missing, disabled, incomplete or unreadable rows without throwing; the
credential resolver returns both secrets for a ready row and throws explicit errors for the three
unavailable states; the setup guide exists; a read-only user can view the provider but cannot edit
it; the existing providers keep their current public behaviour. Prior art: the integrations router,
public-config, resolution, descriptor and provider-guide suites.

**Seam 2 — Checkout route handler.** With the Stripe client stubbed, the route returns a session
URL when ready, the documented status for each unavailable state, for an unknown product, for a
product that is not a live paid product, and for a Stripe failure. It builds the success and
cancel URLs from the canonical origin and reads no environment value. Prior art: route-handler
tests that mock an external SDK.

**Seam 3 — Stripe webhook route handler.** Against the test database and with signatures generated
by the SDK's test helper (no network): an invalid signature is a 400 and writes nothing; a valid
completed session writes one `Purchase` and sends one email; a redelivery of the same session is a
200, writes no second row and sends no second email; a failing email is logged and does not turn
the delivery into a retry; an unhandled event is a 200; an unavailable Integration is a 503 and
writes nothing. Prior art: the Resend webhook route test and the DB-backed integration suites.

**Seam 4 — Public presentation.** The two PAID call-to-action surfaces render the buy action when
available and the explanation when not; the confirmation and cancel pages render instead of
returning nothing. Prior art: the existing React Testing Library component tests.

Automated tests cannot prove that a real checkout completes or that the Stripe dashboard delivers
to the endpoint. That is the manual smoke in the cutover, and it is mandatory before the
environment values are removed. There is no end-to-end test against Stripe in CI.

## Out of Scope

- Subscriptions, Stripe prices, the customer portal, refunds, and any link between a purchase and
  the `Order` model.
- Reviving the embedded checkout, Stripe Elements, or a custom payment UI.
- A connection test for the Stripe provider.
- Delayed or asynchronous payment methods; only the synchronous completed-session path is handled.
- Changes to currency, tax behaviour, allowed payment methods, shipping, discounts or price data.
- Backfilling `stripeSessionId` on existing purchases, and reconciling legacy purchases.
- reCAPTCHA's keys, which are a separate provider and spec.
- Multiple Stripe accounts per Installation, or Stripe Connect.

## Further Notes

- This spec supersedes the body of `.scratch/installation-image/issues/07-stripe-integration.md`.
  That ticket becomes a pointer, so the programme's order and its `Blocked by: 04` stay readable.
- The programme's extraction plan deliberately ordered the providers GTM → reCAPTCHA → Stripe,
  because Stripe is the one that touches money. This is why the spec is separate and why the
  cutover, not the descriptor, is the risky part.
- No new ADR: this is ADR 0023 and ADR 0031 applied to a credential-bearing public provider. Both
  are amended where they state that public readiness ignores credentials and that `NEXT_PUBLIC_*`
  remains acceptable for a per-Installation value.
- The one correctness bug this spec closes is the duplicated `Purchase`. The migration is
  expand-only (nullable unique column), so the rolling replacement cannot fail on old rows.
- The source ticket said the publishable key "reaches the browser at render". That requirement
  belonged to the embedded checkout, which this spec deletes. Hosted-only means the key has no
  browser consumer; it stays as required configuration for account identity and the test/live
  consistency check, and the guarantee that matters — no per-Installation `NEXT_PUBLIC_*` — is
  unchanged.
- Today Stripe is present in the code but not in use in production. The cutover is therefore a
  reactivation, not a migration of live sales; the staging verification still applies, because
  the first real customer must not be the test.
