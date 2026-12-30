import "server-only";

import { INTEGRATION_PROVIDER_STRIPE } from "@/modules/integrations/lib/constants";
import { resolveIntegrationPublicConfig } from "@/modules/integrations/lib/public-config";
import { withIntegrationResolutionCache } from "@/modules/integrations/lib/resolution-cache";

/**
 * Whether the Stripe Integration is ready to take a hosted checkout today.
 * Only the boolean leaves this read: the product template metadata never
 * carries the integration configuration or its secrets.
 */
export async function isProductCheckoutAvailable(): Promise<boolean> {
  const config = await withIntegrationResolutionCache(() =>
    resolveIntegrationPublicConfig(INTEGRATION_PROVIDER_STRIPE),
  );

  return config !== null;
}
