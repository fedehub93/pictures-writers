import Stripe from "stripe";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import {
  INTEGRATION_PROVIDER_STRIPE,
  IntegrationResolutionError,
  resolveIntegrationSecrets,
  withIntegrationResolutionCache,
} from "@/modules/integrations/lib";
import { getStripeClient } from "@/modules/integrations/server/lib/stripe-client";
import { sendWebinarPurchaseEmail } from "@/modules/mails/lib/mail";
import { normalizeEmail } from "@/shared/lib/email";
import { isUniqueConstraintError } from "@/shared/lib/prisma-errors";

const WEBHOOK_UNAVAILABLE = "Webhook is not available";

/**
 * Stripe webhook. Verifies the signature with the webhook secret stored on the
 * `stripe` Integration, then records one `Purchase` per completed Checkout
 * session.
 *
 * The environment is never read: an absent, disabled or incomplete Integration
 * answers 503 and writes nothing. The `stripeSessionId` uniqueness constraint
 * is the idempotency mechanism, so a redelivery is acknowledged without a
 * second row or a second email.
 */
export function POST(req: Request) {
  return withIntegrationResolutionCache(() => handleWebhook(req));
}

async function handleWebhook(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";

  let stripe: Stripe;
  let webhookSecret: string;
  try {
    stripe = await getStripeClient();
    // Resolved through the same per-request cache as the client, so this does
    // not read the row twice.
    ({ webhookSecret } = await resolveIntegrationSecrets(
      INTEGRATION_PROVIDER_STRIPE,
    ));
  } catch (error) {
    if (error instanceof IntegrationResolutionError) {
      // A 5xx makes Stripe retry after the operator fixes the Integration.
      console.warn(
        JSON.stringify({
          area: "stripe_webhook",
          event: "stripe_unavailable",
          reason: error.reason,
        }),
      );

      return new NextResponse(WEBHOOK_UNAVAILABLE, { status: 503 });
    }

    console.error("[STRIPE_WEBHOOK]", error);
    return new NextResponse(WEBHOOK_UNAVAILABLE, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    // Rejected before any database write.
    return new NextResponse("Webhook Error: Invalid signature", {
      status: 400,
    });
  }

  if (event.type !== "checkout.session.completed") {
    return new NextResponse(null, { status: 200 });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const productRootId = session.metadata?.productId;
  const email = normalizeEmail(session.customer_details?.email ?? "") ?? "";

  if (!productRootId) {
    return new NextResponse("Webhook Error: Missing metadata", { status: 400 });
  }

  try {
    await db.purchase.create({
      data: {
        email,
        productId: productRootId,
        stripeSessionId: session.id,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      // The session was already recorded: acknowledge the redelivery without a
      // second row or a second confirmation email.
      return new NextResponse(null, { status: 200 });
    }

    console.error("[STRIPE_WEBHOOK]", error);
    return new NextResponse("Webhook Error", { status: 500 });
  }

  // The purchase is the record; the email is a best-effort notification. A
  // transient send failure stays visible in the log and must not turn the
  // delivery into a retry.
  try {
    const sent = await sendWebinarPurchaseEmail(email, productRootId);
    if (!sent) {
      // The sender reports most misconfigurations and unusable recipients by
      // returning false rather than throwing.
      console.warn(
        "[STRIPE_WEBHOOK] purchase confirmation email was not sent",
        { productRootId },
      );
    }
  } catch (error) {
    console.error("[STRIPE_WEBHOOK] purchase confirmation email failed", {
      error,
      productRootId,
    });
  }

  return new NextResponse(null, { status: 200 });
}
