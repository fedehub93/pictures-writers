import { describe, expect, it } from "vitest";

import {
  isStripePublishableKey,
  stripeConfigSchema,
  stripePublishableKeyMode,
} from "../stripe-config";
import {
  isStripeSecretKey,
  isStripeWebhookSecret,
  stripeSecretKeyMode,
  stripeSecretsSchema,
} from "../stripe-secrets";

describe("stripeConfigSchema", () => {
  it.each([["pk_test_51NxExample"], ["pk_live_51NxExample"]])(
    "accepts the publishable key %s",
    (publishableKey) => {
      expect(stripeConfigSchema.parse({ publishableKey })).toEqual({
        publishableKey,
      });
    },
  );

  it("trims surrounding whitespace", () => {
    expect(
      stripeConfigSchema.parse({ publishableKey: "  pk_test_51NxExample  " }),
    ).toEqual({ publishableKey: "pk_test_51NxExample" });
  });

  it.each([
    [""],
    ["   "],
    ["pk_prod_51NxExample"],
    ["sk_test_51NxExample"],
    ["pk_test_"],
  ])("rejects %j", (publishableKey) => {
    expect(stripeConfigSchema.safeParse({ publishableKey }).success).toBe(
      false,
    );
  });

  it("rejects a missing publishable key", () => {
    expect(stripeConfigSchema.safeParse({}).success).toBe(false);
  });

  it("names the expected shape in the validation message", () => {
    const result = stripeConfigSchema.safeParse({
      publishableKey: "pk_prod_51NxExample",
    });

    expect(result.error?.issues[0]?.message).toContain("pk_test_");
  });

  it("reports the test/live mode of a publishable key", () => {
    expect(stripePublishableKeyMode("pk_test_51NxExample")).toBe("test");
    expect(stripePublishableKeyMode("pk_live_51NxExample")).toBe("live");
    expect(stripePublishableKeyMode("not-a-key")).toBeNull();
  });

  it("reports the test/live mode of a secret key", () => {
    expect(stripeSecretKeyMode("sk_test_51NxExample")).toBe("test");
    expect(stripeSecretKeyMode("sk_live_51NxExample")).toBe("live");
    expect(stripeSecretKeyMode("rk_test_51NxExample")).toBe("test");
    expect(stripeSecretKeyMode("pk_test_51NxExample")).toBeNull();
  });
});

describe("stripe key shape checks", () => {
  it.each([["pk_test_51NxExample"], ["pk_live_51NxExample"]])(
    "recognises %s as a publishable key",
    (value) => {
      expect(isStripePublishableKey(value)).toBe(true);
    },
  );

  it.each([
    ["sk_test_51NxExample"],
    ["sk_live_51NxExample"],
    ["rk_test_51NxExample"],
    ["rk_live_51NxExample"],
  ])("recognises %s as a secret key", (value) => {
    expect(isStripeSecretKey(value)).toBe(true);
  });

  it.each([["sk_prod_51NxExample"], ["sk_51NxExample"], ["api-key"]])(
    "rejects %j as a secret key",
    (value) => {
      expect(isStripeSecretKey(value)).toBe(false);
    },
  );

  it.each([["whsec_51NxExample"], ["whsec_a+/b="]])(
    "recognises %s as a webhook secret",
    (value) => {
      expect(isStripeWebhookSecret(value)).toBe(true);
    },
  );

  it.each([["whsec_"], ["sk_test_51NxExample"], ["secret"]])(
    "rejects %j as a webhook secret",
    (value) => {
      expect(isStripeWebhookSecret(value)).toBe(false);
    },
  );
});

describe("stripeSecretsSchema", () => {
  it("accepts a complete pair and trims each value", () => {
    expect(
      stripeSecretsSchema.parse({
        secretKey: "  sk_test_51NxExample  ",
        webhookSecret: " whsec_51NxExample ",
      }),
    ).toEqual({
      secretKey: "sk_test_51NxExample",
      webhookSecret: "whsec_51NxExample",
    });
  });

  it("accepts a partial update", () => {
    expect(stripeSecretsSchema.parse({ secretKey: "rk_live_51NxExample" })).toEqual({
      secretKey: "rk_live_51NxExample",
    });
  });

  it("rejects a secret key in the wrong shape", () => {
    expect(
      stripeSecretsSchema.safeParse({ secretKey: "pk_test_51NxExample" })
        .success,
    ).toBe(false);
  });

  it("rejects a webhook secret in the wrong shape", () => {
    expect(
      stripeSecretsSchema.safeParse({ webhookSecret: "sk_test_51NxExample" })
        .success,
    ).toBe(false);
  });
});
