# 18: Product action button

Parent: the [spec](../spec.md) (source: the legacy-parity review after tickets 09–15, 2026-12-29).

**What to build:** one generic Action button block that brings the legacy product flows back to product templates without turning the normal Button into a complicated block or creating a button per action. The block lives in the template palette only and is offered only in product detail templates; it reuses the Button's visual fields (label, variant, icon, styles, animation) but has no link target. The author picks an action from a code-registered catalog: `product.checkout` for paid products (creates the Stripe hosted checkout session with the product id and redirects; when the Stripe Integration is unavailable it renders the same checkout-unavailable notice as legacy), `product.download` for an ebook in form mode with a form (opens the gated download modal with the product form, reCAPTCHA, email delivery, submission recording, automations and analytics event of legacy), and `product.submission` for a form-mode webinar/service (navigates to the product's submission sub-route). Applicability follows the legacy views: an action not applicable to the current entity renders no button publicly, while the canvas keeps its selectable marker with the reason. Product context travels through Puck metadata from the server template render and the builder sample snapshot — product identity, slug/url, type, acquisition mode, form and hydrated form content when present, title, cover, and the boolean checkout availability, never integration secrets — so the canvas previews the actions against the sample product and the public render resolves the same server-side context the hard-coded view uses. The sticky mobile bottom CTA and scroll-to-summary stay layout concerns and are not actions. The normal Button block is unchanged.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The Action button block is offered in the template palette only on product detail templates; the normal Button block keeps its current behavior and fields
- [ ] The action catalog is code-registered and v1 offers checkout, download and submission; adding a future action is a catalog entry, not a new block
- [ ] In a product template the checkout action posts the product id to the checkout endpoint and redirects to Stripe, and degrades to the checkout-unavailable notice when Stripe is unavailable
- [ ] In a product template the download action for an applicable ebook opens the gated modal and runs the legacy download flow (form, reCAPTCHA, email delivery, submission recording, automation event and GTM event)
- [ ] In a product template the submission action for an applicable webinar/service navigates to the product's submission sub-route
- [ ] Actions not applicable to the current product render no button publicly; the canvas previews the same availability against the sample product's metadata and keeps a selectable marker with the reason
- [ ] Tests cover each action per product type/acquisition mode, checkout request/redirect and unavailable state, the download flow with mocked email/recaptcha, submission target, inapplicable omission, canvas sample context, palette restriction and unchanged Button; lint, typecheck and the full suite are green
