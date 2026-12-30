# 03: Shared newsletter client form (prefactor, legacy widget unchanged)

**What to build:** The client-side behaviour of the newsletter box — email validation, reCAPTCHA v3 with the existing subscribe action, pending and verifying states, success and error panels, the success GTM event and the call to the existing subscription server action — moves into one shared, parameterised newsletter form component. The legacy post-bottom newsletter widget delegates to it with its existing copy, its legacy primary button and the `blog_post_bottom` location, rendering the same markup, the same states and the same analytics payload as today. The shared component accepts the authored copy, the submit-button variant, the GTM form location and an editing flag; while the editing flag is on, submitting never calls the subscription action and never requests a reCAPTCHA token and the markup is unchanged. No server action, subscription flow, internal Form identity or database migration changes.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] One shared newsletter form component carries the subscription behaviour: validation of the email, reCAPTCHA token request with the existing `subscribe_newsletter` action, pending and verifying states, success panel replacing the form, error panel with retry and the contact line, success-only GTM event with the legacy payload shape, and the call to the existing subscription server action.
- [ ] The legacy post-bottom newsletter widget delegates to the shared component with the legacy copy, the legacy primary button look and the `blog_post_bottom` location, and its rendered markup, success/error copy and GTM payload (`event: "newsletter_signup"`, `form_type: "newsletter"`, `form_location: "blog_post_bottom"`, `page_path`, `page_title`, `email_domain`) match today.
- [ ] The shared component accepts parameterised copy (rich-text main copy, email placeholder, button label, success message, error message), a submit-button variant (default, secondary, outline, ghost with the legacy primary look as default) and the form location.
- [ ] With the editing flag on, a submit attempt does not call the subscription action and does not request a reCAPTCHA token; the markup stays identical to the published form.
- [ ] The existing subscription server action, its double opt-in confirmation flow and the `form.submitted` emit against the internal newsletter Form identity are untouched; the existing newsletter automation emit test stays green.
- [ ] Tests cover the legacy widget's defaults and payload through the shared component, the parameterised copy and variant, the editing-inert behaviour and the success/error panel flows, mocking only the server action and the GTM wrapper.
