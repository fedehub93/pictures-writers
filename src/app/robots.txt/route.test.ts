import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";
import {
  DEFAULT_ROBOTS_AI_CRAWLERS,
  DEFAULT_ROBOTS_DISALLOW_RULES,
  type RobotsConfig,
} from "@/shared/lib/robots";

import { GET } from "./route";

async function seedRobots(robots: RobotsConfig | null, siteUrl: string | null) {
  await db.settings.updateMany({ data: { robots, siteUrl } });
}

async function served(): Promise<{ contentType: string | null; body: string }> {
  const response = await GET();

  return {
    contentType: response.headers.get("content-type"),
    body: await response.text(),
  };
}

describe("GET /robots.txt", () => {
  const siteUrl = "https://canonical.example";

  beforeEach(async () => {
    await seedRobots(null, siteUrl);
  });

  afterEach(async () => {
    await seedRobots(null, null);
  });

  it("serves the neutral defaults until the form is saved", async () => {
    const { contentType, body } = await served();

    expect(contentType).toMatch(/^text\/plain/);
    expect(body).toContain("User-Agent: *\nAllow: /\n");
    for (const rule of DEFAULT_ROBOTS_DISALLOW_RULES) {
      expect(body).toContain(`Disallow: ${rule}\n`);
    }
    for (const crawler of DEFAULT_ROBOTS_AI_CRAWLERS) {
      expect(body).toContain(`User-Agent: ${crawler}\nAllow: /\n`);
    }
    expect(body).toContain(`Sitemap: ${siteUrl}/sitemap.xml\n`);
  });

  it("serves the configuration saved from the backoffice", async () => {
    await seedRobots(
      {
        disallowRules: ["/private/"],
        aiCrawlerPolicy: "block",
        aiCrawlers: ["GPTBot"],
        sitemapEnabled: false,
        extraBlock: "User-agent: MJ12bot\nDisallow: /",
      },
      siteUrl,
    );

    const { body } = await served();

    expect(body).toContain("Disallow: /private/");
    expect(body).toContain("User-Agent: GPTBot\nDisallow: /\n");
    expect(body).toContain("User-agent: MJ12bot\nDisallow: /");
    expect(body).not.toContain("Sitemap:");
    expect(body).not.toContain("User-Agent: Bingbot");
  });

  it("reflects a settings change on the next request without a deploy", async () => {
    const first = await served();
    expect(first.body).toContain("/admin/");

    await seedRobots(
      {
        disallowRules: ["/changed/"],
        aiCrawlerPolicy: "allow",
        aiCrawlers: [],
        sitemapEnabled: true,
        extraBlock: "",
      },
      siteUrl,
    );

    const second = await served();

    expect(second.body).toContain("/changed/");
    expect(second.body).not.toContain("Disallow: /admin/");
  });

  it("omits the sitemap line before the canonical URL is recorded", async () => {
    await seedRobots(null, null);

    const { body } = await served();

    expect(body).not.toContain("Sitemap:");
  });
});
