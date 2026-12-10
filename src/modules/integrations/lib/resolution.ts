import "server-only";

import { db } from "@/shared/lib/db";

import {
  INTEGRATION_PROVIDER_RESEND,
  INTEGRATION_PROVIDER_STRIPE,
  type IntegrationProvider,
} from "./constants";
import { getIntegrationDescriptor, parseIntegrationConfig } from "./providers";
import {
  decryptIntegrationSecrets,
  presentIntegrationSecrets,
} from "./secrets";
import {
  getCachedIntegrationSecrets,
  setCachedIntegrationSecrets,
} from "./resolution-cache";
import {
  IntegrationResolutionError,
  type IntegrationSecrets,
  type IntegrationSecretsByProvider,
  type ResendIntegrationSecrets,
  type StripeIntegrationSecrets,
} from "./types";

type Resolver<P extends IntegrationProvider> = () => Promise<IntegrationSecretsByProvider[P]>;

async function resolveResendSecrets(): Promise<IntegrationSecretsByProvider["resend"]> {
  const row = await db.integration.findUnique({
    where: { provider: INTEGRATION_PROVIDER_RESEND },
  });

  if (!row) {
    throw new IntegrationResolutionError(
      "Resend integration is not configured",
      "not_configured",
    );
  }

  if (!row.isEnabled) {
    throw new IntegrationResolutionError(
      "Resend integration is disabled",
      "disabled",
    );
  }

  let secrets: ResendIntegrationSecrets;
  try {
    secrets = decryptIntegrationSecrets(row.secretEncrypted) as ResendIntegrationSecrets;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new IntegrationResolutionError(
      `Resend integration secrets cannot be decrypted: ${message}`,
      "undecryptable",
    );
  }

  const apiKey = secrets.apiKey;
  if (!apiKey) {
    throw new IntegrationResolutionError(
      "Resend integration is incomplete: apiKey is required",
      "incomplete",
    );
  }

  return {
    apiKey,
    webhookSecret: secrets.webhookSecret,
  };
}

async function resolveStripeSecrets(): Promise<
  IntegrationSecretsByProvider["stripe"]
> {
  const row = await db.integration.findUnique({
    where: { provider: INTEGRATION_PROVIDER_STRIPE },
  });

  if (!row) {
    throw new IntegrationResolutionError(
      "Stripe integration is not configured",
      "not_configured",
    );
  }

  if (!row.isEnabled) {
    throw new IntegrationResolutionError(
      "Stripe integration is disabled",
      "disabled",
    );
  }

  let secrets: StripeIntegrationSecrets;
  try {
    secrets = decryptIntegrationSecrets(
      row.secretEncrypted,
    ) as StripeIntegrationSecrets;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new IntegrationResolutionError(
      `Stripe integration secrets cannot be decrypted: ${message}`,
      "undecryptable",
    );
  }

  const descriptor = getIntegrationDescriptor(INTEGRATION_PROVIDER_STRIPE);
  const config = parseIntegrationConfig(descriptor, row.config);
  const secretKeys = Object.keys(presentIntegrationSecrets(secrets));

  if (!descriptor.isReady({ config, secretKeys, secretValues: secrets })) {
    const missingFields = descriptor.secretFields
      .filter((field) => field.required && !secretKeys.includes(field.key))
      .map((field) => field.key);

    throw new IntegrationResolutionError(
      missingFields.length > 0
        ? `Stripe integration is incomplete: ${missingFields.join(", ")} is required`
        : "Stripe integration is incomplete",
      "incomplete",
    );
  }

  return {
    secretKey: secrets.secretKey,
    webhookSecret: secrets.webhookSecret,
  };
}

const resolvers: Partial<{
  [P in IntegrationProvider]: Resolver<P>;
}> = {
  [INTEGRATION_PROVIDER_RESEND]: resolveResendSecrets,
  [INTEGRATION_PROVIDER_STRIPE]: resolveStripeSecrets,
};

/**
 * Resolve decrypted secrets for a configured integration provider.
 *
 * - No integration row → "not configured", throws an explicit error naming
 *   the provider. The environment is never consulted.
 * - Disabled row → throws an explicit error.
 * - Enabled but incomplete row → throws an explicit error naming the missing
 *   field.
 * - Malformed ciphertext → throws an explicit error.
 *
 * The integration row is the only source of credentials. Resolution is
 * memoized per request when callers wrap the work with
 * `withIntegrationResolutionCache`.
 */
export async function resolveIntegrationSecrets<P extends IntegrationProvider>(
  provider: P,
): Promise<IntegrationSecrets<P>> {
  const cached = getCachedIntegrationSecrets(provider);
  if (cached) {
    return cached;
  }

  const resolver = resolvers[provider];
  if (!resolver) {
    throw new IntegrationResolutionError(
      `Integration ${provider} has no credential resolver`,
      "no_secrets",
    );
  }

  const result = await resolver();
  setCachedIntegrationSecrets(provider, result);
  return result;
}
