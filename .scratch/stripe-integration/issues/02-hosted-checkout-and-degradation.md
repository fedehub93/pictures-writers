# 02: Hosted checkout, degradation and the outcome pages

**What to build:** The buy action creates a Stripe-hosted checkout session from the credentials in
the Integration, the browser is redirected to it, and a completed purchase returns to a
confirmation page that renders. With Stripe absent, disabled or incomplete, the product page still
renders and shows a short explanation instead of a buy action that fails. The embedded checkout
surface and the unused buy modal are gone, and no per-Installation Stripe value is read from the
environment by the browser.

**Blocked by:** 01

**Status:** done

- [x] The checkout path uses the server-only accessor added in 01; the old module-scope client stays in place because the other route still imports it, and is removed in 04.
- [x] The checkout endpoint returns a hosted session URL when ready; 400 for a missing or unknown product and for a product that is not a live, paid product with a positive price; 503 for an absent, disabled or incomplete Integration with one generic body and a server-side reason; 502 when Stripe fails; 500 when the canonical URL is missing.
- [x] The success URL is the canonical origin plus the confirmation route and `{CHECKOUT_SESSION_ID}`; the cancel URL is the canonical origin plus the cancel route.
- [x] The browser redirects to the returned URL and shows a toast on a non-2xx response or on a success response without a URL.
- [x] The confirmation page renders a thank-you, handles a missing session id with a neutral state, and does not call Stripe or read the database; the cancel page renders with a link back to the product.
- [x] Availability is resolved on the server and passed to both PAID call-to-action surfaces; when unavailable, both show the explanation and no button.
- [x] The embedded checkout route, the checkout page and its client component, and the unused buy modal are removed; the browser never loads Stripe.js and no client component reads a publishable key; the client-side Stripe packages have no importer and are removed if unused.
- [x] The guard test's Stripe allowlist is removed, its comment no longer describes a pending Stripe key, and no `NEXT_PUBLIC_*` value remains in shipped source.
- [x] Tests cover the checkout endpoint contract (ready, unavailable, unknown product, non-paid product, Stripe failure) and the buy/explanation rendering on both CTA surfaces, plus both outcome pages.
- [x] The product page with Stripe absent, disabled and incomplete still renders.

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

## Comments

**2026-12-10 — landed in `dcb25eba`.**

- The checkout endpoint resolves the client through `getStripeClient()` inside the per-request
  integration cache; the old module-scope client stays in place for the webhook until 04. It
  answers 200 `{ url }`; 400 for a missing, unknown, non-live, non-paid or non-positive-price
  product; 503 with one generic body and a structured server-side reason for not configured,
  disabled and incomplete; 502 when Stripe fails or returns no URL; 500 when the canonical URL
  is unrecorded.
- `success_url` is `<origin>/shop/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
  `cancel_url` is `<origin>/shop/checkout/error`, carrying `?return=<product path>` when the
  product has a category so the cancel page can link back to the product. The page accepts only
  a same-installation `/shop/<category>/<product>/` path and otherwise falls back to the shop.
- The buy button toasts on a non-2xx response and on a 2xx without a URL.
- The confirmation page renders a thank-you, shows a neutral state when `session_id` is absent,
  and touches neither Stripe nor the database. The cancel page renders and links back.
- `ProductDetailView` resolves Stripe availability once through the fail-open public read and
  passes it to the webinar summary and the mobile bottom bar; both show the explanation and no
  button when unavailable.
- Removed the embedded route, the checkout page and its client component, and the buy modal;
  uninstalled `@stripe/stripe-js` and `@stripe/react-stripe-js`; removed `/shop/checkout` from
  the bundle budget and its baseline.
- The env guard now has no allowlist and rejects any `NEXT_PUBLIC_*` in shipped source.
- Tests: the checkout route contract (ready and both return URLs, version id, missing/unknown/
  no-live/form/zero-price product, each 503 state with one body, Stripe failure, missing URL,
  missing canonical URL, and a source guard against environment reads), the two CTA surfaces,
  the product page with Stripe unavailable, and both outcome pages.
- Verification: `npm run lint` 0 errors (new files clean; only pre-existing warnings);
  `npm run typecheck` clean; `npm run test:run` 318 files / 2863 tests passed;
  `npm run build:agent` succeeded; `npm run check:doc-citations` 0 broken citations.

The Production section stays an operator step: the row is seeded and the staging purchase is
verified before the deploy, and the buy action is hidden until then.
