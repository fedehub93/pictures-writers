# 0060 — Newsletter is a dedicated block over the subscription action, not a dynamic Form

**Status**: accepted

**Date**: 2026-12-30

**Related**: [0057](./0057-page-templates-as-root-plus-version-with-scoped-assignment.md) (page templates), [0058](./0058-dynamic-values-compose-as-raw-string-tokens-with-a-closed-grammar.md) (tokens in rich text), [0041](./0041-inline-text-editing-in-puck-blocks.md) (inline rich-text editing).

## Context

The legacy newsletter box is a hardcoded client form bound to the subscription action: it validates an email, runs reCAPTCHA v3, submits to `subscribe`, sends the double opt-in confirmation email, emits `form.submitted` against the internal "Newsletter (interno)" Form identity with the contact id as idempotency key, sends the success-only `newsletter_signup` GTM event and writes no FormSubmission. An editor rebuilding the post detail in a Page template needs to place that box wherever the design puts it, with full freedom over the copy (one inline rich-text field including the inline-link privacy note) and the block's style.

The existing Form block renders a dynamic Form built in the form designer. Reusing it for the newsletter would change several behaviours the newsletter flow depends on: it would have to read the form's own fields and submission rules, would not keep the fixed `newsletter_signup` event and `form_type`, and its copy and look belong to the form designer rather than the Puck canvas. The internal newsletter Form row is also intentionally inert as a render target: it exists only as the stable `form.submitted` identity for Automations.

## Decision

- The Newsletter stays a dedicated Puck block, offered only in the `POST_DETAIL` template palette, and renders the shared newsletter client form (`NewsletterForm`) over the existing subscription action. The legacy post-bottom widget delegates to the same shared form with its legacy copy and `blog_post_bottom` location, so the two cannot drift.
- The block adds no Prisma migration, no dynamic source and no server-action change. It keeps the internal newsletter Form identity and emits the same `form.submitted` event without writing a FormSubmission; its rich-text copy is authored with the Text descriptor and publishes clean HTML, and while editing the form is inert.
- The block's copy and analytics are authored fields: the main copy is one rich-text `content` field (including the privacy note's inline link), the short form strings keep the legacy defaults with the settings tokens for the Installation-dependent parts, `buttonVariant` offers the design-system button variants, and `formLocation` defaults to `blog_post_bottom` while `event: "newsletter_signup"` and `form_type: "newsletter"` stay fixed.
- **Future migration path.** If the newsletter ever becomes a real dynamic Form, it reuses the same internal Form identity id. Published Automations stay attached because they reference that stable id; only the rendering changes, not the identity or the migrations. The dedicated block can then delegate to the form renderer or be converted from stored documents without a new Form row.

## Considered options

- **Render the newsletter through the existing Form block and a dynamic Form.** Rejected now: it changes the subscription path (reCAPTCHA, double opt-in, internal `form.submitted`, absence of FormSubmission, fixed GTM payload) and moves the editorial copy and look into the form designer instead of the canvas; it is a larger surface change than this feature needs.
- **Keep only the hardcoded legacy widget.** Rejected: a post detail template cannot place, move or restyle the newsletter, so the legacy page can never be rebuilt in Puck.
- **A new block with its own duplicated client form.** Rejected: the legacy widget and the block would drift on validation, reCAPTCHA, success/error panels and analytics. The shared `NewsletterForm` was extracted first (ticket 03) so both paths use one client implementation.
- **Make the Newsletter block a Form designer integration immediately.** Rejected as out of scope: the block's content belongs on the canvas and the internal Form row has no user-editable fields; doing it later reuses the stable identity as described above.

## Consequences

- The newsletter has two render entries (legacy widget and template block) but one client form and one subscription flow; the internal Form row remains an inert Automation trigger identity.
- The block is not available on plain pages, other template types or Site regions, matching its post-detail-template role.
- Changing the newsletter flow in the future must update the shared form, not two separate implementations; migrating to a dynamic Form is a rendering change behind the same Form id.
- Terminology is recorded in `GLOSSARY.md` ("Newsletter", in "Page templates").
