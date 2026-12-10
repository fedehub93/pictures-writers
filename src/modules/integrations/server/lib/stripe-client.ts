import "server-only";

import Stripe from "stripe";

import { INTEGRATION_PROVIDER_STRIPE } from "@/modules/integrations/lib/constants";
import { resolveIntegrationSecrets } from "@/modules/integrations/lib/resolution";
import {
  getCachedIntegrationServerClient,
  setCachedIntegrationServerClient,
} from "@/modules/integrations/lib/resolution-cache";

const STRIPE_API_VERSION = "2026-11-18.endive";

/**
 * The one server-only way to obtain a Stripe client.
 *
 * The secret key comes from the `stripe` Integration row at call time, never
 * from the environment. Resolution is memoized per request when the caller
 * wraps its work with `withIntegrationResolutionCache`; the client itself is
 * memoized the same way.
 *
 * Throws an `IntegrationResolutionError` with an explicit reason when Stripe
 * is not configured, is disabled, or is enabled but incomplete.
 */
export async function getStripeClient(): Promise<Stripe> {
  const cached = getCachedIntegrationServerClient<Stripe>(
    INTEGRATION_PROVIDER_STRIPE,
  );
  if (cached) {
    return cached;
  }

  const { secretKey } = await resolveIntegrationSecrets(
    INTEGRATION_PROVIDER_STRIPE,
  );

  const client = new Stripe(secretKey, {
    apiVersion: STRIPE_API_VERSION,
    typescript: true,
  });

  setCachedIntegrationServerClient(INTEGRATION_PROVIDER_STRIPE, client);
  return client;
}
