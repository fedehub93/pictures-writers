import { describe, expect, it } from "vitest";

import {
  DEFAULT_ROBOTS_AI_CRAWLERS,
  DEFAULT_ROBOTS_CONFIG,
  DEFAULT_ROBOTS_DISALLOW_RULES,
  readRobotsConfig,
  renderRobotsFile,
  validateRobotsConfigInput,
} from "@/shared/lib/robots";

/**
 * The defaults shipped to a new Installation. Pinned as literals so a customer's
 * content or one Installation's paths cannot quietly become everyone's default.
 */
const NEUTRAL_DISALLOW = [
  "/admin/",
  "/api/",
  "/sign-in",
  "/forgot-password",
  "/reset-password",
  "/first-run",
  "/invite/",
  "/draft/",
  "/conferma-sottoscrizione",
  "/rimuovi-sottoscrizione",
  "/shop/checkout/",
  "/shop/*/download",
  "/shop/*/submission",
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
  it("ships neutral rules a new Installation can start from", () => {
    expect(DEFAULT_ROBOTS_DISALLOW_RULES).toEqual(NEUTRAL_DISALLOW);
    expect(DEFAULT_ROBOTS_AI_CRAWLERS).toEqual(TODAYS_AI_CRAWLERS);
    expect(DEFAULT_ROBOTS_CONFIG).toEqual({
      disallowRules: NEUTRAL_DISALLOW,
      aiCrawlerPolicy: "allow",
      aiCrawlers: TODAYS_AI_CRAWLERS,
      sitemapEnabled: true,
      extraBlock: "",
    });
  });

  it("does not carry one Installation's content into the defaults", () => {
    for (const customerPath of [
      "/concorso-tre-colori-2025/",
      "/ebooks/",
      "/ebooks/introduzione-alla-sceneggiatura/",
      "/cos-e-il-linguaggio-cinematografico-scrivere-per-il cinema",
    ]) {
      expect(DEFAULT_ROBOTS_DISALLOW_RULES).not.toContain(customerPath);
    }
  });
});

describe("renderRobotsFile", () => {
  it("renders the file a new Installation serves with the defaults", () => {
    const expected = [
      "User-Agent: *",
      "Allow: /",
      ...NEUTRAL_DISALLOW.map((rule) => `Disallow: ${rule}`),
      "",
      ...TODAYS_AI_CRAWLERS.flatMap((crawler) => [
        `User-Agent: ${crawler}`,
        "Allow: /",
        ...NEUTRAL_DISALLOW.map((rule) => `Disallow: ${rule}`),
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

describe("validateRobotsConfigInput extra block", () => {
  const configWithExtra = (extraBlock: string) => ({
    disallowRules: [],
    aiCrawlerPolicy: "allow" as const,
    aiCrawlers: [],
    sitemapEnabled: true,
    extraBlock,
  });

  function extraBlockError(extraBlock: string): string {
    const result = validateRobotsConfigInput(configWithExtra(extraBlock));
    if (result.ok) {
      throw new Error("expected the extra block to be rejected");
    }
    return result.error;
  }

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

    expect(validateRobotsConfigInput(configWithExtra(block)).ok).toBe(true);
  });

  it("names the offending line when a directive is not part of the grammar", () => {
    const error = extraBlockError(
      "User-agent: MJ12bot\nNotADirective: /private/",
    );

    expect(error).toMatch(/line 2/i);
    expect(error).toContain('"NotADirective: /private/"');
    expect(error).toMatch(/NotADirective/);
  });

  it("names a line that is not a directive at all", () => {
    const error = extraBlockError("User-agent: MJ12bot\njust text");

    expect(error).toMatch(/line 2/i);
    expect(error).toContain('"just text"');
  });

  it("rejects a directive with a malformed value", () => {
    const error = extraBlockError(
      "User-agent: MJ12bot\nDisallow: no-leading-slash",
    );

    expect(error).toMatch(/line 2/i);
  });

  it("rejects a rule that opens the block with no group to belong to", () => {
    const error = extraBlockError("Disallow: /private/");

    expect(error).toMatch(/line 1/i);
    expect(error).toMatch(/User-agent/);
  });

  it("rejects a rule after a blank line ended its group", () => {
    const error = extraBlockError("User-agent: MJ12bot\n\nDisallow: /private/");

    expect(error).toMatch(/line 3/i);
  });

  it("rejects a sitemap that is not an absolute URL", () => {
    const error = extraBlockError("Sitemap: /sitemap.xml");

    expect(error).toMatch(/line 1/i);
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

  it("rejects a disallow rule that carries a line break", () => {
    const result = validateRobotsConfigInput({
      ...valid,
      disallowRules: ["/private/\nDisallow: /everything/"],
    });

    expect(result.ok).toBe(false);
  });

  it("reports the editor's line number, not the trimmed block's", () => {
    const result = validateRobotsConfigInput({
      ...valid,
      extraBlock: "\n\nNotADirective: /x",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/line 3/i);
    }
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
