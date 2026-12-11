import { describe, expect, it } from "vitest";

import {
  DEFAULT_ROBOTS_AI_CRAWLERS,
  DEFAULT_ROBOTS_CONFIG,
  DEFAULT_ROBOTS_DISALLOW_RULES,
  readRobotsConfig,
  renderRobotsFile,
  validateRobotsConfigInput,
  validateRobotsExtraBlock,
} from "@/shared/lib/robots";

/**
 * The rules the site served before the configuration was editable. Pinned as
 * literals so a default drifting away from today's file fails here rather than
 * in a customer's crawler logs.
 */
const TODAYS_DISALLOW = [
  "/admin/",
  "/confirm-subscription",
  "/cancel-subscription",
  "/conferma-sottoscrizione",
  "/rimuovi-sottoscrizione",
  "/download-ebooks",
  "/shop/ebooks/download",
  "/cos-e-il-linguaggio-cinematografico-scrivere-per-il cinema",
  "/ebooks/",
  "/ebooks/introduzione-alla-sceneggiatura/",
  "/concorso-tre-colori-2025/",
];

const TODAYS_AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "PerplexityBot",
  "ClaudeBot",
  "anthropic-ai",
  "Claude-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
];

describe("robots defaults", () => {
  it("seeds the rules the site hardcodes today", () => {
    expect(DEFAULT_ROBOTS_DISALLOW_RULES).toEqual(TODAYS_DISALLOW);
    expect(DEFAULT_ROBOTS_AI_CRAWLERS).toEqual(TODAYS_AI_CRAWLERS);
    expect(DEFAULT_ROBOTS_CONFIG).toEqual({
      disallowRules: TODAYS_DISALLOW,
      aiCrawlerPolicy: "allow",
      aiCrawlers: TODAYS_AI_CRAWLERS,
      sitemapEnabled: true,
      extraBlock: "",
    });
  });
});

describe("renderRobotsFile", () => {
  it("renders the file the metadata route served with the defaults", () => {
    const expected = [
      "User-Agent: *",
      "Allow: /",
      ...TODAYS_DISALLOW.map((rule) => `Disallow: ${rule}`),
      "",
      ...TODAYS_AI_CRAWLERS.flatMap((crawler) => [
        `User-Agent: ${crawler}`,
        "Allow: /",
        ...TODAYS_DISALLOW.map((rule) => `Disallow: ${rule}`),
        "",
      ]),
      "Sitemap: https://example.com/sitemap.xml",
      "",
    ].join("\n");

    expect(renderRobotsFile(DEFAULT_ROBOTS_CONFIG, "https://example.com")).toBe(
      expected,
    );
  });

  it("blocks the configured AI crawlers when the policy is block", () => {
    const rendered = renderRobotsFile(
      {
        ...DEFAULT_ROBOTS_CONFIG,
        aiCrawlerPolicy: "block",
        aiCrawlers: ["GPTBot"],
        disallowRules: ["/admin/"],
      },
      "https://example.com",
    );

    expect(rendered).toContain("User-Agent: GPTBot\nDisallow: /\n");
    expect(rendered).not.toContain("User-Agent: GPTBot\nAllow: /");
  });

  it("omits the sitemap when the switch is off or no URL is recorded", () => {
    const off = renderRobotsFile(
      { ...DEFAULT_ROBOTS_CONFIG, sitemapEnabled: false },
      "https://example.com",
    );
    expect(off).not.toContain("Sitemap:");

    const unrecorded = renderRobotsFile(DEFAULT_ROBOTS_CONFIG, null);
    expect(unrecorded).not.toContain("Sitemap:");
  });

  it("appends a valid extra block after the generated rules", () => {
    const rendered = renderRobotsFile(
      {
        ...DEFAULT_ROBOTS_CONFIG,
        disallowRules: [],
        aiCrawlers: [],
        extraBlock: "User-agent: MJ12bot\nDisallow: /",
      },
      "https://example.com",
    );

    expect(rendered).toContain(
      "User-Agent: *\nAllow: /\n\nUser-agent: MJ12bot\nDisallow: /\n\nSitemap: https://example.com/sitemap.xml\n",
    );
  });
});

describe("validateRobotsExtraBlock", () => {
  it("accepts the directives the robots standard defines", () => {
    const block = [
      "# a comment",
      "",
      "User-agent: MJ12bot",
      "Disallow: /private/",
      "Allow: /private/public/",
      "Crawl-delay: 10",
      "Sitemap: https://example.com/news.xml",
      "Host: example.com",
    ].join("\n");

    expect(validateRobotsExtraBlock(block)).toBeNull();
  });

  it("names the offending line when a directive is not part of the grammar", () => {
    const error = validateRobotsExtraBlock(
      "User-agent: MJ12bot\nNotADirective: /private/",
    );

    expect(error).toEqual({
      line: 2,
      text: "NotADirective: /private/",
      reason: expect.stringMatching(/NotADirective/),
    });
  });

  it("names a line that is not a directive at all", () => {
    const error = validateRobotsExtraBlock("User-agent: MJ12bot\njust text");

    expect(error).toMatchObject({ line: 2, text: "just text" });
  });

  it("rejects a directive with a malformed value", () => {
    const error = validateRobotsExtraBlock("Disallow: no-leading-slash");

    expect(error).toMatchObject({ line: 1, text: "Disallow: no-leading-slash" });
  });

  it("rejects a sitemap that is not an absolute URL", () => {
    const error = validateRobotsExtraBlock("Sitemap: /sitemap.xml");

    expect(error).toMatchObject({ line: 1 });
  });
});

describe("readRobotsConfig", () => {
  it("returns the defaults for a setting that was never saved", () => {
    expect(readRobotsConfig(null)).toEqual(DEFAULT_ROBOTS_CONFIG);
    expect(readRobotsConfig(undefined)).toEqual(DEFAULT_ROBOTS_CONFIG);
  });

  it("keeps a saved configuration and fills what it omits", () => {
    expect(readRobotsConfig({ disallowRules: ["/private/"] })).toEqual({
      ...DEFAULT_ROBOTS_CONFIG,
      disallowRules: ["/private/"],
    });
  });

  it("ignores a malformed stored value instead of serving garbage", () => {
    expect(
      readRobotsConfig({
        disallowRules: "not-an-array",
        aiCrawlerPolicy: "maybe",
        aiCrawlers: [42, ""],
        sitemapEnabled: "yes",
        extraBlock: 7,
      }),
    ).toEqual(DEFAULT_ROBOTS_CONFIG);
  });

  it("can save an empty rule list, distinct from never having saved", () => {
    const config = readRobotsConfig({
      disallowRules: [],
      aiCrawlers: [],
      extraBlock: "",
    });

    expect(config.disallowRules).toEqual([]);
    expect(config.aiCrawlers).toEqual([]);
  });
});

describe("validateRobotsConfigInput", () => {
  const valid = {
    disallowRules: ["/admin/"],
    aiCrawlerPolicy: "allow",
    aiCrawlers: ["GPTBot"],
    sitemapEnabled: true,
    extraBlock: "",
  };

  it("accepts the seeded defaults, so saving the form unchanged is possible", () => {
    expect(validateRobotsConfigInput(DEFAULT_ROBOTS_CONFIG)).toEqual({
      ok: true,
      config: DEFAULT_ROBOTS_CONFIG,
    });
  });

  it("accepts a complete configuration and normalizes whitespace", () => {
    const result = validateRobotsConfigInput({
      disallowRules: ["  /admin/  ", "", "  "],
      aiCrawlerPolicy: "block",
      aiCrawlers: [" GPTBot ", "", "PerplexityBot"],
      sitemapEnabled: false,
      extraBlock: "  User-agent: MJ12bot\nDisallow: /\n",
    });

    expect(result).toEqual({
      ok: true,
      config: {
        disallowRules: ["/admin/"],
        aiCrawlerPolicy: "block",
        aiCrawlers: ["GPTBot", "PerplexityBot"],
        sitemapEnabled: false,
        extraBlock: "User-agent: MJ12bot\nDisallow: /",
      },
    });
  });

  it("rejects an unknown policy", () => {
    const result = validateRobotsConfigInput({
      ...valid,
      aiCrawlerPolicy: "maybe",
    });

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/policy/i),
    });
  });

  it("rejects a disallow rule that is not a path", () => {
    const result = validateRobotsConfigInput({
      ...valid,
      disallowRules: ["admin"],
    });

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/admin/),
    });
  });

  it("rejects an invalid extra block, naming its line", () => {
    const result = validateRobotsConfigInput({
      ...valid,
      extraBlock: "User-agent: MJ12bot\nNotADirective: /x",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/line 2/i);
      expect(result.error).toMatch(/NotADirective/);
    }
  });
});
