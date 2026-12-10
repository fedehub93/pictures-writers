import * as z from "zod";

import {
  stripePublishableKeyMode,
  type StripeKeyMode,
} from "./stripe-config";

const SECRET_KEY_PATTERN = /^[sr]k_(test|live)_[A-Za-z0-9]+$/;
const WEBHOOK_SECRET_PATTERN = /^whsec_[A-Za-z0-9_+/=-]+$/;

export const STRIPE_SECRET_KEY_MESSAGE =
  "Secret key must start with sk_test_, sk_live_, rk_test_ or rk_live_";
export const STRIPE_WEBHOOK_SECRET_MESSAGE =
  "Webhook secret must start with whsec_";

export function isStripeSecretKey(value: string): boolean {
  return SECRET_KEY_PATTERN.test(value.trim());
}

export function isStripeWebhookSecret(value: string): boolean {
  return WEBHOOK_SECRET_PATTERN.test(value.trim());
}

/** The test/live mode of a secret or restricted key, or `null` when invalid. */
export function stripeSecretKeyMode(value: string): StripeKeyMode | null {
  const match = SECRET_KEY_PATTERN.exec(value.trim());
  return match ? (match[1] as StripeKeyMode) : null;
}

/**
 * Whether a publishable key and a secret key share a mode. `null` means one of
 * the two values is not a valid key, so there is no mode to compare and the
 * shape validation owns that error instead.
 */
export function stripeKeyModesMatch(
  publishableKey: string,
  secretKey: string,
): boolean | null {
  const publishableMode = stripePublishableKeyMode(publishableKey);
  const secretMode = stripeSecretKeyMode(secretKey);
  if (!publishableMode || !secretMode) {
    return null;
  }
  return publishableMode === secretMode;
}

/**
 * Stripe write-only secrets.
 *
 * Both fields are optional in the schema so an update can carry only the
 * value being replaced; the descriptor's readiness rule decides whether the
 * stored pair is complete. Values are trimmed before validation.
 */
export const stripeSecretsSchema = z.object({
  secretKey: z
    .string()
    .trim()
    .regex(SECRET_KEY_PATTERN, STRIPE_SECRET_KEY_MESSAGE)
    .optional(),
  webhookSecret: z
    .string()
    .trim()
    .regex(WEBHOOK_SECRET_PATTERN, STRIPE_WEBHOOK_SECRET_MESSAGE)
    .optional(),
});

export type StripeSecrets = z.infer<typeof stripeSecretsSchema>;

export const stripeSecretFields = [
  { key: "secretKey", label: "Secret key", required: true },
  { key: "webhookSecret", label: "Webhook secret", required: true },
] as const;
