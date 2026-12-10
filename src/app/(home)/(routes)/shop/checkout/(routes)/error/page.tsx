import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";

import { Button } from "@/shared/ui/button";

const SHOP_HREF = "/shop/" as Route;

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
};

/**
 * The page Stripe returns the buyer to after a cancelled payment. The checkout
 * route puts the product path in `return`, so the buyer can go back to the
 * product; a missing or foreign value falls back to the shop.
 */
const Page = async (props: PageProps<"/shop/checkout/error">) => {
  const { return: returnPath } = await props.searchParams;
  const href = productReturnHref(returnPath);
  const backToProduct = href !== SHOP_HREF;

  return (
    <section className="h-full w-full items-center">
      <div className="flex w-full flex-col items-center justify-center gap-y-6 px-5 py-32 text-center">
        <h1 className="text-3xl font-extrabold text-primary xl:text-5xl">
          Pagamento annullato
        </h1>
        <p className="max-w-xl text-lg">
          {backToProduct
            ? "Non è stato effettuato alcun addebito. Puoi tornare al prodotto e riprovare quando vuoi."
            : "Non è stato effettuato alcun addebito. Puoi tornare allo shop e riprovare quando vuoi."}
        </p>
        <Button asChild>
          <Link href={href}>
            {backToProduct ? "Torna al prodotto" : "Torna allo shop"}
          </Link>
        </Button>
      </div>
    </section>
  );
};

/**
 * Only a same-installation product path is accepted: `/shop/<category>/<product>/`.
 * Anything else (another host, another section, a malformed value) falls back
 * to the shop instead of becoming an open link.
 */
function productReturnHref(value: string | string[] | undefined): Route {
  if (
    typeof value === "string" &&
    /^\/shop\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/$/.test(value)
  ) {
    return value as Route;
  }

  return SHOP_HREF;
}

export default Page;
