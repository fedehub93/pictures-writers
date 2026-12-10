# 01: Stripe provider, form and readiness

**What to build:** Stripe appears in the Integrations backoffice as its own provider, with the
publishable key in non-secret configuration and the secret key and webhook secret as write-only
secrets. The admin can edit, enable and disable it; "enabled" is refused unless every required
value is present and the publishable and secret keys are in the same test/live mode. The public
read of the provider returns the publishable key only when the row is enabled and complete, and
nothing otherwise. A server-only accessor returns a Stripe client from the stored secret key, so
the routes can migrate to it in the next tickets. No checkout behaviour changes in this ticket.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `stripe` is declared as a provider and listed in the catalogue; the descriptor, the config schema, the secrets schema, the setup guide and the admin form are registered like every other provider.
- [x] The form edits the publishable key and the two secrets; a blank secret field keeps the current value; no secret is ever returned by a read.
- [x] The publishable key is accepted only in the `pk_test_` / `pk_live_` shape; the secret key only as `sk_` / `rk_` test or live; the webhook secret only as `whsec_`; surrounding whitespace is normalised.
- [x] Enabling is rejected server-side when the publishable key or either secret is missing, and when the publishable and secret keys are in different modes.
- [x] The provider card reports not configured, disabled and ready; a read-only user can view it and cannot edit it; the audit entry carries configuration and secret presence, never a secret value.
- [x] The public configuration read returns the publishable key for an enabled, complete row and `null` for missing, disabled, incomplete or unreadable rows, without throwing; readiness includes the presence of the required secrets, never their values, and the secret-presence lookup runs only for descriptors that declare secret fields.
- [x] The credential resolver returns both secrets for a ready row and throws an explicit "not configured" / "disabled" / "incomplete" error for the other states.
- [x] A server-only accessor returns a Stripe client built from the stored secret key, memoized per request, and throws explicitly for the three unavailable states.
- [x] Saving or toggling the provider revalidates the public site through the existing settings scope; the existing providers keep their public behaviour.
- [x] No Prisma migration and no change to the generic Integration CRUD, list projection or admin surface.
- [x] The provider, its form, its public read and the new accessor introduce no environment read; the existing checkout route and webhook keep their current environment reads until their own tickets.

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

## Comments

**2026-12-10 — landed in `d6948f2e`.**

- Added the `stripe` provider: `stripe-config.ts` (publishable-key schema and test/live mode),
  `stripe-secrets.ts` (secret-key and webhook-secret schemas and fields), the descriptor, a neutral
  card icon and the admin form. Registered in `INTEGRATION_DESCRIPTORS`, `SERVER_DESCRIPTORS` and
  `PROVIDER_SETUP_GUIDES`.
- The public read now derives the stored secret **key names** (never values) and passes them to
  `isReady`, but only for descriptors that declare secret fields. GTM and Iubenda keep the empty
  list and are unchanged.
- The credential resolver (`resolveIntegrationSecrets("stripe")`) returns both secrets for a ready
  row and throws `IntegrationResolutionError` for not configured, disabled, undecryptable and
  incomplete rows, naming a missing required field.
- `getStripeClient()` in `server/lib/stripe-client.ts` builds the SDK client from the stored secret
  key and memoizes it per request through the existing integration cache. It is unused by the
  routes until tickets 02 and 03, as planned.
- The shared enable context gained one optional `secretValues` field so the test/live mode rule can
  run where the decrypted value exists (save, enable and list). The public read still passes no
  values; a mixed pair is rejected by the admin paths and cannot be stored by the backoffice. The
  CRUD schemas, endpoints and list-projection fields are unchanged.
- The card and details dialog now show `Not configured` / `Disabled` / `Ready` (plus `Incomplete`
  for an enabled row that lost a required value) instead of only Enabled/Disabled.

Verification: `npm run lint` 0 errors; `npx tsc --noEmit` clean; `npm run test:run` 314 files /
2835 tests passed; `npm run build:agent` succeeded.
