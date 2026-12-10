import { describe, expect, it } from "vitest";

import { INTEGRATION_PROVIDERS } from "../../constants";
import {
  INTEGRATION_DESCRIPTORS,
  getIntegrationDescriptor,
  getIntegrationSecretPresence,
  parseIntegrationConfig,
} from "..";

describe("integration provider descriptors", () => {
  it("describes every known provider", () => {
    expect(Object.keys(INTEGRATION_DESCRIPTORS).sort()).toEqual(
      [...INTEGRATION_PROVIDERS].sort(),
    );
  });

  it("summarises secret presence without exposing secret values", () => {
    const descriptor = getIntegrationDescriptor("resend");

    const presence = getIntegrationSecretPresence(descriptor, ["apiKey"]);

    expect(presence).toEqual([
      {
        key: "apiKey",
        label: "API key",
        required: true,
        present: true,
      },
      {
        key: "webhookSecret",
        label: "Webhook secret",
        required: false,
        present: false,
      },
    ]);
    expect(JSON.stringify(presence)).not.toContain("apiKey-value");
  });

  it("reads configuration through the provider's own schema", () => {
    const descriptor = getIntegrationDescriptor("resend");

    expect(parseIntegrationConfig(descriptor, { unexpected: "value" })).toEqual(
      {},
    );
  });

  it("describes Iubenda as a public provider without credentials or a test", () => {
    const descriptor = getIntegrationDescriptor("iubenda");

    expect(descriptor.presentation.name).toBe("Iubenda");
    expect(descriptor.secretFields).toEqual([]);
    expect(descriptor.secretsSchema).toBeUndefined();
    expect(descriptor.connectionTest).toBeUndefined();
    expect(descriptor.affectsPublicSite).toBe(true);
  });

  it("validates Iubenda identifiers and defaults the boolean options", () => {
    const descriptor = getIntegrationDescriptor("iubenda");

    const parsed = descriptor.configSchema.parse({
      siteId: "3303495",
      cookiePolicyId: "123456",
      lang: "it",
    });

    expect(parsed).toEqual({
      siteId: "3303495",
      cookiePolicyId: "123456",
      lang: "it",
      autoblocking: true,
      consentMode: true,
    });

    expect(
      descriptor.configSchema.safeParse({
        siteId: "not-a-number",
        cookiePolicyId: "123456",
        lang: "it",
      }).success,
    ).toBe(false);
    expect(
      descriptor.isReady({
        config: { siteId: "3303495" },
        secretKeys: [],
      }),
    ).toBe(false);
  });

  it("describes Google Tag Manager as a public provider without credentials or a test", () => {
    const descriptor = getIntegrationDescriptor("gtm");

    expect(descriptor.presentation.name).toBe("Google Tag Manager");
    expect(descriptor.presentation.description).toMatch(/container/i);
    expect(descriptor.secretFields).toEqual([]);
    expect(descriptor.secretsSchema).toBeUndefined();
    expect(descriptor.connectionTest).toBeUndefined();
    expect(descriptor.affectsPublicSite).toBe(true);
  });

  it("readies Google Tag Manager only for a valid container id", () => {
    const descriptor = getIntegrationDescriptor("gtm");

    expect(
      descriptor.isReady({
        config: { containerId: "GTM-ABC1234" },
        secretKeys: [],
      }),
    ).toBe(true);
    expect(
      descriptor.isReady({ config: {}, secretKeys: [] }),
    ).toBe(false);
    expect(
      descriptor.isReady({
        config: { containerId: "GT-XXXX" },
        secretKeys: [],
      }),
    ).toBe(false);
  });

  it("describes Stripe as a public, credential-bearing provider without a test", () => {
    const descriptor = getIntegrationDescriptor("stripe");

    expect(descriptor.presentation.name).toBe("Stripe");
    expect(descriptor.presentation.description).toMatch(/hosted checkout/i);
    expect(descriptor.secretFields).toEqual([
      { key: "secretKey", label: "Secret key", required: true },
      { key: "webhookSecret", label: "Webhook secret", required: true },
    ]);
    expect(descriptor.secretsSchema).toBeDefined();
    expect(descriptor.connectionTest).toBeUndefined();
    expect(descriptor.affectsPublicSite).toBe(true);
  });

  it("readies Stripe only for a valid publishable key and both stored secrets", () => {
    const descriptor = getIntegrationDescriptor("stripe");
    const config = { publishableKey: "pk_test_51NxExample" };

    expect(
      descriptor.isReady({
        config,
        secretKeys: ["secretKey", "webhookSecret"],
      }),
    ).toBe(true);
    expect(descriptor.isReady({ config, secretKeys: [] })).toBe(false);
    expect(
      descriptor.isReady({
        config,
        secretKeys: ["secretKey"],
      }),
    ).toBe(false);
    expect(
      descriptor.isReady({
        config: {},
        secretKeys: ["secretKey", "webhookSecret"],
      }),
    ).toBe(false);
    expect(
      descriptor.isReady({
        config: { publishableKey: "pk_prod_51NxExample" },
        secretKeys: ["secretKey", "webhookSecret"],
      }),
    ).toBe(false);
  });

  it("rejects a Stripe key pair whose test/live modes differ", () => {
    const descriptor = getIntegrationDescriptor("stripe");

    expect(
      descriptor.isReady({
        config: { publishableKey: "pk_live_51NxExample" },
        secretKeys: ["secretKey", "webhookSecret"],
        secretValues: {
          secretKey: "sk_test_51NxExample",
          webhookSecret: "whsec_51NxExample",
        },
      }),
    ).toBe(false);

    expect(
      descriptor.isReady({
        config: { publishableKey: "pk_live_51NxExample" },
        secretKeys: ["secretKey", "webhookSecret"],
        secretValues: {
          secretKey: "sk_live_51NxExample",
          webhookSecret: "whsec_51NxExample",
        },
      }),
    ).toBe(true);
  });
});
