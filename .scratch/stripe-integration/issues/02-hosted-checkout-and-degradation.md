# 02: Hosted checkout, degradation and the outcome pages

**What to build:** The buy action creates a Stripe-hosted checkout session from the credentials in
the Integration, the browser is redirected to it, and a completed purchase returns to a
confirmation page that renders. With Stripe absent, disabled or incomplete, the product page still
renders and shows a short explanation instead of a buy action that fails. The embedded checkout
surface and the unused buy modal are gone, and no per-Installation Stripe value is read from the
environment by the browser.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The checkout path uses the server-only accessor added in 01; the old module-scope client stays in place because the other route still imports it, and is removed in 04.
- [ ] The checkout endpoint returns a hosted session URL when ready; 400 for a missing or unknown product and for a product that is not a live, paid product with a positive price; 503 for an absent, disabled or incomplete Integration with one generic body and a server-side reason; 502 when Stripe fails; 500 when the canonical URL is missing.
- [ ] The success URL is the canonical origin plus the confirmation route and `{CHECKOUT_SESSION_ID}`; the cancel URL is the canonical origin plus the cancel route.
- [ ] The browser redirects to the returned URL and shows a toast on a non-2xx response or on a success response without a URL.
- [ ] The confirmation page renders a thank-you, handles a missing session id with a neutral state, and does not call Stripe or read the database; the cancel page renders with a link back to the product.
- [ ] Availability is resolved on the server and passed to both PAID call-to-action surfaces; when unavailable, both show the explanation and no button.
- [ ] The embedded checkout route, the checkout page and its client component, and the unused buy modal are removed; the browser never loads Stripe.js and no client component reads a publishable key; the client-side Stripe packages have no importer and are removed if unused.
- [ ] The guard test's Stripe allowlist is removed, its comment no longer describes a pending Stripe key, and no `NEXT_PUBLIC_*` value remains in shipped source.
- [ ] Tests cover the checkout endpoint contract (ready, unavailable, unknown product, non-paid product, Stripe failure) and the buy/explanation rendering on both CTA surfaces, plus both outcome pages.
- [ ] The product page with Stripe absent, disabled and incomplete still renders.

## Production

Seed the Stripe Integration — publishable key, secret key and webhook secret — in the running
Installation **before** this deploy: the checkout path stops reading the secret key from the
environment. Verify a test purchase on a staging copy. Undo by restoring the previous deploy and
the environment values; between the deploy and a correct Integration the buy action is hidden,
never broken.

## Notes

The canonical URL is already delivered by ticket 04 of the installation programme, so it is a
precondition here, not a blocker. Pricing, currency, tax and the allowed payment methods do not
change.

The confirmation page deliberately does not verify the session with Stripe: the webhook is the
source of truth and may lag the redirect, and the page must render even when Stripe is
unreachable. The receipt travels by email.
