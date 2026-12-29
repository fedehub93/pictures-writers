import { describe, expect, it } from "vitest";

import { dynamicTextSource, type DynamicSources } from "@/shared/lib/dynamic-sources";
import {
  buildMergedDynamicSources,
  buildSettingsDynamicSources,
  getSettingsDynamicSourceDefinitions,
} from "@/shared/lib/dynamic-settings-sources";

const settings = {
  siteName: "Pictures Writers",
  siteUrl: "https://pictures-writers.example/",
  logoUrl: "https://cdn.example/logo.png",
  contactEmail: "hello@pictures-writers.example",
  organizationName: null,
  organizationFounder: "Federico",
  organizationFoundingDate: "2020",
  organizationAddress: "Via Roma 1, Roma",
  socials: [
    { key: "YOUTUBE", url: "https://youtube.com/@pictureswriters" },
    { key: "TWITTER", url: "javascript:alert(1)" },
    { key: "INSTAGRAM", url: "   " },
  ],
};

describe("settings dynamic sources", () => {
  it("builds every fixed settings source plus one url source per configured channel", () => {
    const sources = buildSettingsDynamicSources(settings);

    expect(Object.keys(sources).sort()).toEqual(
      [
        "settings.contactEmail",
        "settings.logoUrl",
        "settings.organizationAddress",
        "settings.organizationFounder",
        "settings.organizationFoundingDate",
        "settings.organizationName",
        "settings.siteName",
        "settings.siteUrl",
        "settings.social.twitter",
        "settings.social.youtube",
      ].sort(),
    );

    expect(sources["settings.siteName"]?.value).toBe("Pictures Writers");
    expect(sources["settings.contactEmail"]?.value).toBe(
      "hello@pictures-writers.example",
    );
    // The organisation name falls back to the site name when unset.
    expect(sources["settings.organizationName"]?.value).toBe(
      "Pictures Writers",
    );
    expect(sources["settings.organizationFounder"]?.value).toBe("Federico");
    expect(sources["settings.organizationFoundingDate"]?.value).toBe("2020");
    expect(sources["settings.organizationAddress"]?.value).toBe(
      "Via Roma 1, Roma",
    );
    expect(sources["settings.logoUrl"]).toEqual({
      category: "image",
      value: { src: "https://cdn.example/logo.png", alt: "Pictures Writers" },
      html: "https://cdn.example/logo.png",
    });
    expect(sources["settings.siteUrl"]?.value).toBe(
      "https://pictures-writers.example/",
    );
    expect(sources["settings.social.youtube"]?.value).toBe(
      "https://youtube.com/@pictureswriters",
    );
    // Empty channels are not offered; unsafe URLs validate to nothing.
    expect(sources["settings.social.instagram"]).toBeUndefined();
    expect(sources["settings.social.twitter"]?.value).toBeNull();
    expect(sources["settings.social.twitter"]?.html).toBe("");
  });

  it("lists the same vocabulary the builder produces for the picker", () => {
    const definitions = getSettingsDynamicSourceDefinitions(settings.socials);

    expect(definitions.map((definition) => definition.key).sort()).toEqual(
      Object.keys(buildSettingsDynamicSources(settings)).sort(),
    );
    for (const definition of definitions) {
      expect(typeof definition.formatter).toBe("function");
      expect(typeof definition.escaper).toBe("function");
    }
  });

  it("escapes settings text for Content-field HTML", () => {
    const sources = buildSettingsDynamicSources({
      ...settings,
      siteName: `Tom & "Jerry" <b>`,
    });

    expect(sources["settings.siteName"]?.value).toBe(`Tom & "Jerry" <b>`);
    expect(sources["settings.siteName"]?.html).toBe(
      "Tom &amp; &quot;Jerry&quot; &lt;b&gt;",
    );
  });

  it("rejects an unsafe site url and logo address", () => {
    const sources = buildSettingsDynamicSources({
      ...settings,
      siteUrl: "javascript:alert(1)",
      logoUrl: "javascript:alert(1)",
    });

    expect(sources["settings.siteUrl"]?.value).toBeNull();
    expect(sources["settings.logoUrl"]?.value).toBeNull();
  });

  it("lets entity sources override settings sources on a colliding key", () => {
    const entity: DynamicSources = {
      "settings.siteName": dynamicTextSource("Entity name"),
      "post.title": dynamicTextSource("Post title"),
    };

    const merged = buildMergedDynamicSources(settings, entity);

    expect(merged["settings.siteName"]?.value).toBe("Entity name");
    expect(merged["post.title"]?.value).toBe("Post title");
    expect(merged["settings.contactEmail"]?.value).toBe(
      "hello@pictures-writers.example",
    );
  });
});
