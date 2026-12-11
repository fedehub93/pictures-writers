import React, { FC } from "react";
import { Organization, WithContext } from "schema-dts";
import { JsonLd } from "./json-ld";

export interface OrganizationJsonLdProps {
  url: string;
  name: string;
  logo?: string | null;
  description?: string;
  sameAs?: string[];
  contactEmail?: string | null;
  /** The primary language of the site, e.g. "it". */
  availableLanguage?: string;
  /** A free-text postal address, if the Installation records one. */
  address?: string | null;
  /** ISO 3166-1 alpha-2 country code, e.g. "IT". */
  addressCountry?: string | null;
  founder?: string | null;
  /** The organisation's founding year or ISO date. */
  foundingDate?: string | null;
}

export const OrganizationJsonLd: FC<OrganizationJsonLdProps> = ({
  name,
  url,
  logo,
  description,
  sameAs,
  contactEmail,
  availableLanguage,
  address,
  addressCountry,
  founder,
  foundingDate,
}) => {
  const postalAddress = address
    ? {
        "@type": "PostalAddress" as const,
        streetAddress: address,
        ...(addressCountry ? { addressCountry } : {}),
      }
    : addressCountry
      ? {
          "@type": "PostalAddress" as const,
          addressCountry,
        }
      : undefined;

  const json: WithContext<Organization> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    name,
    url,
    ...(logo ? { logo } : {}),
    ...(description ? { description } : {}),
    ...(sameAs && sameAs.length > 0 ? { sameAs } : {}),
    ...(contactEmail
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: contactEmail,
            ...(availableLanguage
              ? { availableLanguage: [availableLanguage] }
              : {}),
          },
        }
      : {}),
    ...(postalAddress ? { address: postalAddress } : {}),
    ...(founder
      ? {
          founder: {
            "@type": "Person",
            name: founder,
          },
        }
      : {}),
    ...(foundingDate ? { foundingDate } : {}),
  };

  return <JsonLd json={json} />;
};
