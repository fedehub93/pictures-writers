import { describe, expect, it } from "vitest";

import {
  DEFAULT_SITE_LOCALE,
  htmlLanguage,
  openGraphLocale,
  parseContactEmailInput,
  parseCountryInput,
  parseLocaleInput,
  parseOptionalTextInput,
  schemaLanguage,
} from "../site-identity";

describe("parseContactEmailInput", () => {
  it("trims an address and treats an empty value as cleared", () => {
    expect(parseContactEmailInput("  support@example.com  ")).toEqual({
      ok: true,
      value: "support@example.com",
    });
    expect(parseContactEmailInput("")).toEqual({ ok: true, value: null });
    expect(parseContactEmailInput(null)).toEqual({ ok: true, value: null });
  });

  it("rejects an address without a local part or domain", () => {
    for (const value of ["not-an-email", "@example.com", "support@", "a b"]) {
      const parsed = parseContactEmailInput(value);

      expect(parsed.ok).toBe(false);
    }
  });
});

describe("parseLocaleInput", () => {
  it("canonicalizes a language tag", () => {
    expect(parseLocaleInput("it-it")).toEqual({ ok: true, value: "it-IT" });
    expect(parseLocaleInput("EN")).toEqual({ ok: true, value: "en" });
  });

  it("clears an empty locale and rejects a tag the runtime does not parse", () => {
    expect(parseLocaleInput("  ")).toEqual({ ok: true, value: null });
    expect(parseLocaleInput("not a locale").ok).toBe(false);
  });
});

describe("parseCountryInput", () => {
  it("stores the country as an upper-case ISO code", () => {
    expect(parseCountryInput(" it ")).toEqual({ ok: true, value: "IT" });
  });

  it("rejects anything that is not two letters", () => {
    for (const value of ["ITA", "1T", "I"]) {
      expect(parseCountryInput(value).ok).toBe(false);
    }
  });
});

describe("parseOptionalTextInput", () => {
  it("trims the value, clears an empty one, and enforces the maximum", () => {
    expect(parseOptionalTextInput("  Acme  ", "Name", 10)).toEqual({
      ok: true,
      value: "Acme",
    });
    expect(parseOptionalTextInput("   ", "Name", 10)).toEqual({
      ok: true,
      value: null,
    });
    expect(parseOptionalTextInput("x".repeat(11), "Name", 10).ok).toBe(false);
  });
});

describe("metadata language formats", () => {
  it("uses the primary subtag for html and the locale for schema.org", () => {
    expect(htmlLanguage("it-IT")).toBe("it");
    expect(schemaLanguage("it-IT")).toBe("it-IT");
    expect(openGraphLocale("it-IT")).toBe("it_IT");
  });

  it("falls back to a neutral locale when none is recorded", () => {
    expect(DEFAULT_SITE_LOCALE).toBe("en-US");
    expect(htmlLanguage(null)).toBe("en");
    expect(openGraphLocale(undefined)).toBe("en_US");
  });
});
