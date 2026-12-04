import Stripe from "stripe";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { getCanonicalUrl } from "@/data/settings";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";

export async function POST(req: Request) {
  const { productId } = await req.json();

  try {
    // const user = await currentUser();
    // if (!user || !user.id || !user.emailAddresses?.[0]?.emailAddress) {
    //   return new NextResponse("Unauthorized", { status: 401 });
    // }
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

    // const purchase = await db.purchase.findUnique({
    //   where: {
    //     userId_courseId: {
    //       userId: user.id,
    //       courseId: params.courseId,
    //     },
    //   },
    // });

    // if (purchase) {
    //   return new NextResponse("Already purchased", { status: 400 });
    // }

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
          unit_amount: Math.round(1 * 100),
        },
      },
    ];

    // let stripeCustomer = await db.stripeCustomer.findUnique({
    //   where: {
    //     userId: user.id,
    //   },
    //   select: {
    //     stripeCustomerId: true,
    //   },
    // });

    const stripeCustomer = null;

    if (!stripeCustomer) {
      // stripeCustomer = await stripe.customers.create({
      //   email: user.emailAddresses[0].emailAddress,
      // });
      // stripeCustomer = await db.stripeCustomer.create({
      //   data: {
      //     userId: user.id,
      //     stripeCustomerId: customer.id,
      //   },
      // });
    }

    const session = await stripe.checkout.sessions.create({
      // customer: stripeCustomer.id,
      line_items,
      mode: "payment",
      ui_mode: "embedded",
      return_url: `${siteUrl}/shop/checkout?success=1`,
      allowed_payment_method_types: ["card"],
      automatic_tax: { enabled: true },
      metadata: {
        productId: root.id,
        // userId: user.id,
      },
    });

    return NextResponse.json({
      id: session.id,
      client_secret: session.client_secret,
    });
  } catch (error) {
    console.log("[CHECKOUT_EMBEDDED]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
