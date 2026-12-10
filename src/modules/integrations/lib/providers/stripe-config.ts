import * as z from "zod";

const PUBLISHABLE_KEY_PATTERN = /^pk_(test|live)_[A-Za-z0-9]+$/;

export type StripeKeyMode = "test" | "live";

/**
 * The test/live mode of a publishable key, or `null` when the value is not a
 * `pk_test_` / `pk_live_` key. Used to reject a configuration that mixes a
 * live publishable key with a test secret key (or the reverse).
 */
export function stripePublishableKeyMode(value: string): StripeKeyMode | null {
  const match = PUBLISHABLE_KEY_PATTERN.exec(value.trim());
  return match ? (match[1] as StripeKeyMode) : null;
}

export function isStripePublishableKey(value: string): boolean {
  return PUBLISHABLE_KEY_PATTERN.test(value.trim());
}

/**
 * Non-secret Stripe configuration.
 *
 * The publishable key is stored as configuration because it identifies the
 * Stripe account and carries the test/live mode that the secret key must
 * share. It is trimmed before validation so a key pasted with surrounding
 * whitespace is accepted.
 */
export const stripeConfigSchema = z.object({
  publishableKey: z
    .string()
    .trim()
    .min(1, "Publishable key is required")
    .regex(
      PUBLISHABLE_KEY_PATTERN,
      "Publishable key must look like pk_test_… or pk_live_…",
    ),
});

export type StripeConfig = z.infer<typeof stripeConfigSchema>;
