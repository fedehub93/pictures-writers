import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/shared/ui/button";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
};

/**
 * The page Stripe returns the buyer to after a completed payment.
 *
 * It deliberately does not verify the session with Stripe and does not read
 * the database: the webhook is the source of truth and may lag the redirect,
 * and this page has to render even when Stripe is unreachable. The receipt
 * travels by email.
 */
const Page = async (props: PageProps<"/shop/checkout/success">) => {
  const { session_id: sessionId } = await props.searchParams;
  const confirmed = typeof sessionId === "string" && sessionId.length > 0;

  return (
    <section className="h-full w-full items-center">
      <div className="flex w-full flex-col items-center justify-center gap-y-6 px-5 py-32 text-center">
        <h1 className="text-3xl font-extrabold text-primary xl:text-5xl">
          {confirmed ? "Grazie per il tuo acquisto" : "Nessun pagamento da confermare"}
        </h1>
        <p className="max-w-xl text-lg">
          {confirmed
            ? "Il pagamento è andato a buon fine. Riceverai la ricevuta via email."
            : "Non risulta alcun pagamento da confermare. Se hai completato un acquisto, la conferma arriverà via email."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild>
            <Link href="/shop/">Torna allo shop</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Torna alla home</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default Page;
