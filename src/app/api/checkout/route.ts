import Stripe from "stripe";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { convertToSubcurrency } from "@/lib/format";
import { getCanonicalUrl } from "@/data/settings";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";

export async function POST(req: Request) {
  const { productId } = await req.json();

  try {
    const root = await db.productRoot.findFirst({
      where: {
        OR: [{ id: productId }, { versions: { some: { id: productId } } }],
      },
      select: {
        id: true,
        liveVersion: {
          select: {
            id: true,
            title: true,
            price: true,
            imageCover: { select: mediaAddressSelect },
          },
        },
      },
    });

    const product = root?.liveVersion;

    if (!root || !product) {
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

    const coverImageUrl = product.imageCover
      ? withMediaUrl(product.imageCover).url
      : null;

    const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      {
        quantity: 1,
        price_data: {
          currency: "EUR",
          product_data: {
            name: product.title,
            description: "PRODUCT DESCRIPTION",
            images:
              coverImageUrl && siteUrl
                ? [absoluteMediaUrl(coverImageUrl, siteUrl)]
                : [],
          },
          unit_amount: convertToSubcurrency(product.price || 0),
        },
      },
    ];

    const session = await stripe.checkout.sessions.create({
      line_items,
      mode: "payment",
      ui_mode: "hosted",
      allowed_payment_method_types: ["card", "paypal"],
      automatic_tax: { enabled: true },
      success_url: `${siteUrl}/shop/checkout/success`,
      cancel_url: `${siteUrl}/shop/checkout/error`,
      metadata: {
        productId: root.id,
        productRootId: root.id,
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.log("[CHECKOUT]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
