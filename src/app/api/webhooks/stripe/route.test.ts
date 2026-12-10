import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/mails/lib/mail", () => ({
  sendWebinarPurchaseEmail: vi.fn(),
}));

import { ProductType } from "@/generated/prisma";
import {
  INTEGRATION_PROVIDER_STRIPE,
  encryptIntegrationSecrets,
} from "@/modules/integrations/lib";
import { sendWebinarPurchaseEmail } from "@/modules/mails/lib/mail";
import { db } from "@/shared/lib/db";

import { POST } from "./route";

const WEBHOOK_SECRET = "whsec_51NxWebhookSecret";
const SECRET_KEY = "sk_test_51NxExample";
const PAYLOAD_SECRET = "whsec_51NxOtherWebhookSecret";
const BUYER_EMAIL = "buyer@example.com";

// A client used only to sign payloads with the SDK's test helper. It never
// performs a network call.
const signer = new Stripe(SECRET_KEY, { typescript: true });

const originalEncryptionKey = process.env.SECRETS_ENCRYPTION_KEY;

let productRootId: string;
let productRootSlug: string;

function stripeIntegration(overrides: {
  isEnabled?: boolean;
  storedSecrets?: Record<string, string>;
} = {}) {
  return db.integration.create({
    data: {
      provider: INTEGRATION_PROVIDER_STRIPE,
      isEnabled: overrides.isEnabled ?? true,
      config: { publishableKey: "pk_test_51NxExample" },
      secretEncrypted: encryptIntegrationSecrets(
        overrides.storedSecrets ?? {
          secretKey: SECRET_KEY,
          webhookSecret: WEBHOOK_SECRET,
        },
      ),
    },
  });
}

function completedSessionEvent(
  sessionId: string,
  metadata: Record<string, string> | null = { productId: productRootId },
) {
  return {
    id: `evt_${randomUUID()}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        customer_details: { email: BUYER_EMAIL },
        metadata: metadata ?? {},
      },
    },
  };
}

function signedRequest(
  event: unknown,
  options: { secret?: string } = {},
) {
  const payload = JSON.stringify(event);
  const signature = signer.webhooks.generateTestHeaderString({
    payload,
    secret: options.secret ?? WEBHOOK_SECRET,
  });

  return new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Stripe-Signature": signature,
    },
    body: payload,
  });
}

async function purchaseCount() {
  return db.purchase.count({ where: { productId: productRootId } });
}

beforeEach(async () => {
  vi.clearAllMocks();
  process.env.SECRETS_ENCRYPTION_KEY = "primary-key-0123456789abcdef";

  await db.integration.deleteMany({
    where: { provider: INTEGRATION_PROVIDER_STRIPE },
  });

  productRootSlug = `webhook-${randomUUID()}`;
  const root = await db.productRoot.create({
    data: { slug: productRootSlug, type: ProductType.WEBINAR },
  });
  productRootId = root.id;

  vi.mocked(sendWebinarPurchaseEmail).mockResolvedValue(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();

  await db.integration.deleteMany({
    where: { provider: INTEGRATION_PROVIDER_STRIPE },
  });
  await db.purchase.deleteMany({ where: { productId: productRootId } });
  await db.productRoot.deleteMany({ where: { id: productRootId } });

  if (originalEncryptionKey === undefined) {
    delete process.env.SECRETS_ENCRYPTION_KEY;
  } else {
    process.env.SECRETS_ENCRYPTION_KEY = originalEncryptionKey;
  }
});

describe("POST /api/webhooks/stripe", () => {
  it("records one purchase and sends one confirmation for a completed session", async () => {
    await stripeIntegration();
    const sessionId = `cs_test_${randomUUID()}`;

    const response = await POST(
      signedRequest(completedSessionEvent(sessionId)),
    );

    expect(response.status).toBe(200);

    const purchase = await db.purchase.findUnique({
      where: { stripeSessionId: sessionId },
    });

    expect(purchase).toMatchObject({
      email: BUYER_EMAIL,
      productId: productRootId,
      stripeSessionId: sessionId,
    });
    expect(sendWebinarPurchaseEmail).toHaveBeenCalledTimes(1);
    expect(sendWebinarPurchaseEmail).toHaveBeenCalledWith(
      BUYER_EMAIL,
      productRootId,
    );
  });

  it("acknowledges a redelivery without a second row or a second email", async () => {
    await stripeIntegration();
    const event = completedSessionEvent(`cs_test_${randomUUID()}`);

    const first = await POST(signedRequest(event));
    const second = await POST(signedRequest(event));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    await expect(purchaseCount()).resolves.toBe(1);
    expect(sendWebinarPurchaseEmail).toHaveBeenCalledTimes(1);
  });

  it("returns 400 for an invalid signature and writes nothing", async () => {
    await stripeIntegration();
    const event = completedSessionEvent(`cs_test_${randomUUID()}`);

    const response = await POST(
      signedRequest(event, { secret: PAYLOAD_SECRET }),
    );

    expect(response.status).toBe(400);
    await expect(purchaseCount()).resolves.toBe(0);
    expect(sendWebinarPurchaseEmail).not.toHaveBeenCalled();
  });

  it("acknowledges an unhandled event type without a write", async () => {
    await stripeIntegration();

    const response = await POST(
      signedRequest({
        id: `evt_${randomUUID()}`,
        object: "event",
        type: "customer.created",
        data: { object: { id: "cus_1", object: "customer" } },
      }),
    );

    expect(response.status).toBe(200);
    await expect(purchaseCount()).resolves.toBe(0);
    expect(sendWebinarPurchaseEmail).not.toHaveBeenCalled();
  });

  it("returns 400 for a completed session without product metadata", async () => {
    await stripeIntegration();

    const response = await POST(
      signedRequest(completedSessionEvent(`cs_test_${randomUUID()}`, null)),
    );

    expect(response.status).toBe(400);
    await expect(purchaseCount()).resolves.toBe(0);
    expect(sendWebinarPurchaseEmail).not.toHaveBeenCalled();
  });

  it("records the purchase when the confirmation email fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(sendWebinarPurchaseEmail).mockRejectedValue(
      new Error("mail provider down"),
    );
    await stripeIntegration();
    const sessionId = `cs_test_${randomUUID()}`;

    const response = await POST(
      signedRequest(completedSessionEvent(sessionId)),
    );

    expect(response.status).toBe(200);
    await expect(purchaseCount()).resolves.toBe(1);
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining("confirmation email failed"),
      expect.anything(),
    );
  });

  it("records the purchase and logs when the confirmation email is not sent", async () => {
    vi.mocked(sendWebinarPurchaseEmail).mockResolvedValue(false);
    await stripeIntegration();

    const response = await POST(
      signedRequest(completedSessionEvent(`cs_test_${randomUUID()}`)),
    );

    expect(response.status).toBe(200);
    await expect(purchaseCount()).resolves.toBe(1);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("confirmation email was not sent"),
      expect.anything(),
    );
  });

  it.each(["not_configured", "disabled", "incomplete"] as const)(
    "returns a retryable 503 and writes nothing when Stripe is %s",
    async (providerState) => {
      if (providerState === "disabled") {
        await stripeIntegration({ isEnabled: false });
      } else if (providerState === "incomplete") {
        await stripeIntegration({ storedSecrets: { secretKey: SECRET_KEY } });
      }

      const response = await POST(
        signedRequest(completedSessionEvent(`cs_test_${randomUUID()}`)),
      );

      expect(response.status).toBe(503);
      await expect(purchaseCount()).resolves.toBe(0);
      expect(sendWebinarPurchaseEmail).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining(`"reason":"${providerState}"`),
      );
    },
  );

  it("resolves the webhook secret from the Integration, not the environment", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src/app/api/webhooks/stripe/route.ts"),
      "utf8",
    );

    expect(source).not.toMatch(/process\.env/);
    expect(source).not.toContain("@/lib/stripe");
  });
});
