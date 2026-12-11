import React, { FC } from "react";
import { WebSite, WithContext } from "schema-dts";
import { JsonLd } from "./json-ld";

export interface WebSiteJsonLdProps {
  url: string;
  name: string;
  description?: string;
  /** The full language tag stored in settings, e.g. "it-IT". */
  language?: string;
  /** The Installation logo, already absolute. */
  logo?: string | null;
}

export const WebSiteJsonLd: FC<WebSiteJsonLdProps> = ({
  url,
  name,
  description,
  language,
  logo,
}) => {
  const json: WithContext<WebSite> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}#website`,
    name,
    description,
    url,
    inLanguage: language,
    publisher: {
      "@type": "Organization",
      "@id": `${url}#organization`,
      name,
      url,
      ...(logo
        ? {
            logo: {
              "@type": "ImageObject",
              url: logo,
            },
          }
        : {}),
    },
  };

  return <JsonLd json={json} />;
};
