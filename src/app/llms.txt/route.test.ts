import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import { GET as getLlmsFullTxt } from "../llms-full.txt/route";
import { GET as getLlmsTxt } from "./route";

let settingsId: string;
let original: { siteName: string | null; siteUrl: string | null };
let siteName: string;

beforeAll(async () => {
  const settings = await getSettings();
  settingsId = settings.id;
  original = { siteName: settings.siteName, siteUrl: settings.siteUrl };

  siteName = `Route Installation ${randomUUID()}`;
  await db.settings.update({
    where: { id: settingsId },
    data: { siteName, siteUrl: "https://llms-route.example" },
  });
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { siteName: original.siteName, siteUrl: original.siteUrl },
  });
});

describe("GET /llms.txt", () => {
  it("serves the Installation's text file", async () => {
    const response = await getLlmsTxt();

    expect(response.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(await response.text()).toContain(`# ${siteName}`);
  });
});

describe("GET /llms-full.txt", () => {
  it("serves the Installation's full text file", async () => {
    const response = await getLlmsFullTxt();

    expect(response.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(await response.text()).toContain(`# ${siteName} — full content`);
  });
});
