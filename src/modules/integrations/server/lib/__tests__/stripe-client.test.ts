import { afterEach, beforeEach, describe, expect, it } from "vitest";

import Stripe from "stripe";

import { db } from "@/shared/lib/db";

import {
  INTEGRATION_PROVIDER_STRIPE,
  encryptIntegrationSecrets,
  IntegrationResolutionError,
  withIntegrationResolutionCache,
} from "@/modules/integrations/lib";

import { getStripeClient } from "../stripe-client";

const config = { publishableKey: "pk_test_51NxExample" };
const secrets = {
  secretKey: "sk_test_51NxExample",
  webhookSecret: "whsec_51NxExample",
};

const originalPrimaryKey = process.env.SECRETS_ENCRYPTION_KEY;

async function resetStripeIntegration() {
  await db.integration.deleteMany({
    where: { provider: INTEGRATION_PROVIDER_STRIPE },
  });
}

async function createStripeRow(overrides: {
  isEnabled?: boolean;
  config?: Record<string, unknown>;
  storedSecrets?: Record<string, string>;
  secretEncrypted?: string;
} = {}) {
  return db.integration.create({
    data: {
      provider: INTEGRATION_PROVIDER_STRIPE,
      isEnabled: overrides.isEnabled ?? true,
      config: overrides.config ?? config,
      secretEncrypted:
        overrides.secretEncrypted ??
        encryptIntegrationSecrets(overrides.storedSecrets ?? secrets),
    },
  });
}

beforeEach(async () => {
  process.env.SECRETS_ENCRYPTION_KEY = "primary-key-0123456789abcdef";
  await resetStripeIntegration();
});

afterEach(async () => {
  await resetStripeIntegration();

  if (originalPrimaryKey === undefined) {
    delete process.env.SECRETS_ENCRYPTION_KEY;
  } else {
    process.env.SECRETS_ENCRYPTION_KEY = originalPrimaryKey;
  }
});

describe("getStripeClient", () => {
  it("returns a Stripe client for an enabled, complete integration", async () => {
    await createStripeRow();

    await withIntegrationResolutionCache(async () => {
      await expect(getStripeClient()).resolves.toBeInstanceOf(Stripe);
    });
  });

  it("memoizes the client per request", async () => {
    await createStripeRow();

    await withIntegrationResolutionCache(async () => {
      const first = await getStripeClient();
      await resetStripeIntegration();
      const second = await getStripeClient();

      expect(second).toBe(first);
    });
  });

  it("reports not configured when no integration row exists", async () => {
    await expect(getStripeClient()).rejects.toThrow(
      /\bStripe\b.*not configured/i,
    );
  });

  it("reports disabled when the integration is disabled", async () => {
    await createStripeRow({ isEnabled: false });

    await expect(getStripeClient()).rejects.toThrow(
      /Stripe integration is disabled/i,
    );
  });

  it("reports incomplete when a required secret is missing", async () => {
    await createStripeRow({
      storedSecrets: { secretKey: "sk_test_51NxExample" },
    });

    await expect(getStripeClient()).rejects.toThrow(/webhookSecret/i);
  });

  it("throws an explicit integration error for an unavailable state", async () => {
    await expect(getStripeClient()).rejects.toBeInstanceOf(
      IntegrationResolutionError,
    );
  });
});
