import Stripe from "stripe";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { convertToSubcurrency } from "@/lib/format";
import { getCanonicalUrl } from "@/data/settings";
import { ProductAcquisitionMode } from "@/generated/prisma";
import {
  IntegrationResolutionError,
  withIntegrationResolutionCache,
} from "@/modules/integrations/lib";
import { getStripeClient } from "@/modules/integrations/server/lib/stripe-client";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";

const CHECKOUT_UNAVAILABLE = "Checkout is not available";

/**
 * Creates a Stripe-hosted checkout session for one live, paid product.
 *
 * The credentials come from the `stripe` Integration through the server-only
 * accessor; the environment is never read. A bad product is a 400, an
 * unavailable provider a generic 503, a Stripe failure a 502, and a missing
 * canonical URL a 500.
 */
export function POST(req: Request) {
  return withIntegrationResolutionCache(() => handleCheckout(req));
}

async function handleCheckout(req: Request) {
  const productId = await readProductId(req);

  if (!productId) {
    return new NextResponse("Not found", { status: 400 });
  }

  const root = await db.productRoot.findFirst({
    where: {
      OR: [{ id: productId }, { versions: { some: { id: productId } } }],
    },
    select: {
      id: true,
      slug: true,
      liveVersion: {
        select: {
          id: true,
          title: true,
          price: true,
          acquisitionMode: true,
          imageCover: { select: mediaAddressSelect },
          category: { select: { slug: true } },
        },
      },
    },
  });

  const product = root?.liveVersion;

  if (!root || !product) {
    return new NextResponse("Not found", { status: 400 });
  }

  // A free or form-based product must not become a zero-price checkout.
  if (
    product.acquisitionMode !== ProductAcquisitionMode.PAID ||
    !product.price ||
    product.price <= 0
  ) {
    return new NextResponse("Not found", { status: 400 });
  }

  // Stripe fetches the image itself and returns the buyer to this address,
  // so both use the Installation's recorded canonical URL.
  const siteUrl = await getCanonicalUrl();

  if (!siteUrl) {
    return new NextResponse("The canonical URL is not configured", {
      status: 500,
    });
  }

  let stripe: Stripe;
  try {
    stripe = await getStripeClient();
  } catch (error) {
    if (error instanceof IntegrationResolutionError) {
      // The reason is logged, never returned: the buyer gets one neutral body
      // for every unavailable state.
      console.warn(
        JSON.stringify({
          area: "checkout",
          event: "stripe_unavailable",
          reason: error.reason,
        }),
      );

      return new NextResponse(CHECKOUT_UNAVAILABLE, { status: 503 });
    }

    console.error("[CHECKOUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }

  const coverImageUrl = product.imageCover
    ? withMediaUrl(product.imageCover).url
    : null;

  // The cancel page links back to the product. The cancel route is the only
  // redirect URL the contract names, so the return path travels as a query
  // parameter rather than replacing the route.
  const cancelUrl = product.category
    ? `${siteUrl}/shop/checkout/error?return=${encodeURIComponent(
        `/shop/${product.category.slug}/${root.slug}/`,
      )}`
    : `${siteUrl}/shop/checkout/error`;

  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: 1,
      price_data: {
        currency: "EUR",
        product_data: {
          name: product.title,
          description: "PRODUCT DESCRIPTION",
          images: coverImageUrl
            ? [absoluteMediaUrl(coverImageUrl, siteUrl)]
            : [],
        },
        unit_amount: convertToSubcurrency(product.price),
      },
    },
  ];

  try {
    const session = await stripe.checkout.sessions.create({
      line_items,
      mode: "payment",
      ui_mode: "hosted",
      allowed_payment_method_types: ["card", "paypal"],
      automatic_tax: { enabled: true },
      success_url: `${siteUrl}/shop/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl,
      metadata: {
        productId: root.id,
        productRootId: root.id,
      },
    });

    if (!session.url) {
      console.error("[CHECKOUT] Stripe returned no hosted session URL");
      return new NextResponse(CHECKOUT_UNAVAILABLE, { status: 502 });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("[CHECKOUT]", error);
    return new NextResponse(CHECKOUT_UNAVAILABLE, { status: 502 });
  }
}

async function readProductId(req: Request): Promise<string | null> {
  try {
    const body = (await req.json()) as { productId?: unknown };

    return typeof body?.productId === "string" && body.productId.trim()
      ? body.productId
      : null;
  } catch {
    return null;
  }
}
