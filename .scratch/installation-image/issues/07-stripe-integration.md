# 07: Stripe as an Integration, and a checkout that completes

**What to build:** Stripe becomes an Integration provider, with the publishable key in
configuration and the secret key and webhook secret as stored secrets. The shop resolves them at
render, the webhook verifies with the stored secret, the hosted single-product checkout
completes on a confirmation page, and an Installation without Stripe hides the buy action with
an explanation instead of failing.

**Blocked by:** 04 (The canonical URL and the captcha site key come from the server at render).

**Status:** ready-for-agent

**Production:** Seed the Stripe values in the Integration before the deploy that removes the
environment reads, and verify checkout on a staging copy first. Undo by restoring the previous
deploy.

- [ ] Stripe appears in the backoffice with its own form, reports not configured, disabled and ready, and can be enabled and edited.
- [ ] The publishable key reaches the browser from the server at render; no public environment variable is read.
- [ ] A purchase completes, lands on a confirmation page, and the purchase is recorded once.
- [ ] The webhook rejects an invalid signature and accepts a valid one using the stored secret.
- [ ] With Stripe absent or disabled the product page still renders and the buy action is hidden.
- [ ] No subscriptions, prices, customer portal, refunds or Order linkage are introduced.
