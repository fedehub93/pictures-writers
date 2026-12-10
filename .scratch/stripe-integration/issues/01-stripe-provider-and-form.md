# 01: Stripe provider, form and readiness

**What to build:** Stripe appears in the Integrations backoffice as its own provider, with the
publishable key in non-secret configuration and the secret key and webhook secret as write-only
secrets. The admin can edit, enable and disable it; "enabled" is refused unless every required
value is present and the publishable and secret keys are in the same test/live mode. The public
read of the provider returns the publishable key only when the row is enabled and complete, and
nothing otherwise. A server-only accessor returns a Stripe client from the stored secret key, so
the routes can migrate to it in the next tickets. No checkout behaviour changes in this ticket.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `stripe` is declared as a provider and listed in the catalogue; the descriptor, the config schema, the secrets schema, the setup guide and the admin form are registered like every other provider.
- [ ] The form edits the publishable key and the two secrets; a blank secret field keeps the current value; no secret is ever returned by a read.
- [ ] The publishable key is accepted only in the `pk_test_` / `pk_live_` shape; the secret key only as `sk_` / `rk_` test or live; the webhook secret only as `whsec_`; surrounding whitespace is normalised.
- [ ] Enabling is rejected server-side when the publishable key or either secret is missing, and when the publishable and secret keys are in different modes.
- [ ] The provider card reports not configured, disabled and ready; a read-only user can view it and cannot edit it; the audit entry carries configuration and secret presence, never a secret value.
- [ ] The public configuration read returns the publishable key for an enabled, complete row and `null` for missing, disabled, incomplete or unreadable rows, without throwing; readiness includes the presence of the required secrets, never their values, and the secret-presence lookup runs only for descriptors that declare secret fields.
- [ ] The credential resolver returns both secrets for a ready row and throws an explicit "not configured" / "disabled" / "incomplete" error for the other states.
- [ ] A server-only accessor returns a Stripe client built from the stored secret key, memoized per request, and throws explicitly for the three unavailable states.
- [ ] Saving or toggling the provider revalidates the public site through the existing settings scope; the existing providers keep their public behaviour.
- [ ] No Prisma migration and no change to the generic Integration CRUD, list projection or admin surface.
- [ ] The provider, its form, its public read and the new accessor introduce no environment read; the existing checkout route and webhook keep their current environment reads until their own tickets.

## Production

Additive: no environment read changes and no public behaviour change until a Stripe row exists and
is enabled. Deploying needs no seeding; the row is created by the first save in the backoffice.

## Notes

The readiness rule is the one place where this provider differs from the earlier ones: Stripe is
the first provider that is both publicly rendered and credential-bearing, so the public read must
evaluate the same "complete" rule as the enable path. The change is limited to passing the names
of the stored secret keys into the existing readiness check, and only when the descriptor declares
secret fields. The public read still returns only non-secret configuration.

The accessor is deliberately added here and left unused by the routes until the next two tickets.
The old module-scope client stays in place: the checkout and the webhook still import it, so
deleting it now would break the build. The final ticket removes it together with the build-time
placeholders.

The form, the descriptor registration and the provider-guide parity test follow the GTM, Iubenda
and Resend precedents. The provider icon is a neutral card icon, not a brand asset.
