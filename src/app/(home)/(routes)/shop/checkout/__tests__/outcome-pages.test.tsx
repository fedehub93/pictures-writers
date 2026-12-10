import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import CancelPage from "@/app/(home)/(routes)/shop/checkout/(routes)/error/page";
import SuccessPage from "@/app/(home)/(routes)/shop/checkout/(routes)/success/page";

function successProps(sessionId?: string): PageProps<"/shop/checkout/success"> {
  return {
    params: Promise.resolve({}),
    searchParams: Promise.resolve(
      sessionId === undefined ? {} : { session_id: sessionId },
    ),
  };
}

function cancelProps(
  returnPath?: string,
): PageProps<"/shop/checkout/error"> {
  return {
    params: Promise.resolve({}),
    searchParams: Promise.resolve(
      returnPath === undefined ? {} : { return: returnPath },
    ),
  };
}

describe("checkout confirmation page", () => {
  it("renders a thank-you when Stripe returns a session id", async () => {
    const html = renderToStaticMarkup(
      await SuccessPage(successProps("cs_test_123")),
    );

    expect(html).toContain("Grazie per il tuo acquisto");
    expect(html).toContain("Riceverai la ricevuta via email");
  });

  it("renders a neutral state when the session id is missing", async () => {
    const html = renderToStaticMarkup(await SuccessPage(successProps()));

    expect(html).toContain("Nessun pagamento da confermare");
    expect(html).not.toContain("Grazie per il tuo acquisto");
  });

  it("links back to the shop instead of depending on a session", async () => {
    const html = renderToStaticMarkup(await SuccessPage(successProps()));

    expect(html).toContain('href="/shop">');
  });
});

describe("checkout cancel page", () => {
  it("links back to the product when the checkout route supplied its path", async () => {
    const html = renderToStaticMarkup(
      await CancelPage(cancelProps("/shop/categoria/webinar-test/")),
    );

    expect(html).toContain("Pagamento annullato");
    expect(html).toContain("Non è stato effettuato alcun addebito");
    expect(html).toContain("Torna al prodotto");
    expect(html).toContain('href="/shop/categoria/webinar-test"');
  });

  it("falls back to the shop when no product path was supplied", async () => {
    const html = renderToStaticMarkup(await CancelPage(cancelProps()));

    expect(html).toContain("Torna allo shop");
    expect(html).toContain('href="/shop">');
  });

  it("ignores a return path that leaves the shop", async () => {
    const html = renderToStaticMarkup(
      await CancelPage(cancelProps("https://evil.example/checkout")),
    );

    expect(html).toContain("Torna allo shop");
    expect(html).not.toContain("evil.example");
  });
});
