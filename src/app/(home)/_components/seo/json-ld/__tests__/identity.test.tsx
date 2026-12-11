import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrganizationJsonLd } from "../organization";
import { WebSiteJsonLd } from "../website";

function jsonLd(html: string): Record<string, unknown> {
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );

  if (!match) throw new Error("The component rendered no JSON-LD");

  return JSON.parse(match[1]) as Record<string, unknown>;
}

describe("OrganizationJsonLd", () => {
  it("publishes the contact, language, address and founder from settings", () => {
    const html = renderToStaticMarkup(
      <OrganizationJsonLd
        name="Acme"
        url="https://acme.test/"
        logo="https://acme.test/logo.png"
        contactEmail="hello@acme.test"
        availableLanguage="it"
        address="Via Roma 1, 00100 Roma"
        addressCountry="IT"
        founder="Ada Lovelace"
        foundingDate="2023"
      />,
    );

    const json = jsonLd(html);

    expect(json).toMatchObject({
      name: "Acme",
      url: "https://acme.test/",
      logo: "https://acme.test/logo.png",
      contactPoint: {
        email: "hello@acme.test",
        availableLanguage: ["it"],
      },
      address: {
        "@type": "PostalAddress",
        streetAddress: "Via Roma 1, 00100 Roma",
        addressCountry: "IT",
      },
      founder: { "@type": "Person", name: "Ada Lovelace" },
      foundingDate: "2023",
    });
  });

  it("falls back to the country when no street address is recorded", () => {
    const json = jsonLd(
      renderToStaticMarkup(
        <OrganizationJsonLd
          name="Acme"
          url="https://acme.test/"
          addressCountry="IT"
        />,
      ),
    );

    expect(json.address).toEqual({
      "@type": "PostalAddress",
      addressCountry: "IT",
    });
  });

  it("omits every identity field a fresh Installation has not recorded", () => {
    const json = jsonLd(
      renderToStaticMarkup(
        <OrganizationJsonLd name="Acme" url="https://acme.test/" />,
      ),
    );

    expect(json).not.toHaveProperty("logo");
    expect(json).not.toHaveProperty("contactPoint");
    expect(json).not.toHaveProperty("address");
    expect(json).not.toHaveProperty("founder");
    expect(json).not.toHaveProperty("foundingDate");
  });
});

describe("WebSiteJsonLd", () => {
  it("publishes the locale and the Installation logo", () => {
    const json = jsonLd(
      renderToStaticMarkup(
        <WebSiteJsonLd
          name="Acme"
          url="https://acme.test/"
          language="it-IT"
          logo="https://acme.test/logo.png"
        />,
      ),
    );

    expect(json).toMatchObject({
      inLanguage: "it-IT",
      publisher: {
        name: "Acme",
        logo: { url: "https://acme.test/logo.png" },
      },
    });
  });
});
