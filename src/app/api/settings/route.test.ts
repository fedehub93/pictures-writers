import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/shared/lib/db";
import { buildMediaDeliveryUrl } from "@/modules/media/lib/manifest";
import {
  MEDIA_QUOTA_DEFAULT_MB,
  PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
} from "@/modules/media/lib/quota";
import {
  resetMediaQuota,
  setPublicOriginReserveMb,
} from "@/modules/media/server/__tests__/quota-fixtures";
import {
  resetStorageDriverSetting,
  setStorageDriverSetting,
} from "@/modules/media/server/__tests__/storage-setting-fixtures";

import { PATCH } from "./route";

vi.mock("@/lib/auth-service", () => ({
  authAdmin: async () => ({ id: "admin-user" }),
}));

function patch(body: unknown): Request {
  return new Request("http://localhost/api/settings", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function storedStorageDriver(): Promise<string | null | undefined> {
  const settings = await db.settings.findFirst({
    select: { storageDriver: true },
  });

  return settings?.storageDriver;
}

describe("PATCH /api/settings storageDriver", () => {
  beforeEach(async () => {
    await setStorageDriverSetting(null);
  });

  afterEach(async () => {
    await resetStorageDriverSetting();
  });

  it("saves local disk as the active driver", async () => {
    const response = await PATCH(patch({ storageDriver: "local" }));

    expect(response.status).toBe(200);
    await expect(storedStorageDriver()).resolves.toBe("local");
  });

  it("rejects an unknown driver instead of silently defaulting", async () => {
    const response = await PATCH(patch({ storageDriver: "s3" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/local/i);
    await expect(storedStorageDriver()).resolves.toBeNull();
  });

  it("refuses the removed provider as a choice", async () => {
    const response = await PATCH(patch({ storageDriver: "uploadthing" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/local/i);
    await expect(storedStorageDriver()).resolves.toBeNull();
  });

  it("rejects clearing the choice with null", async () => {
    const response = await PATCH(patch({ storageDriver: null }));

    expect(response.status).toBe(400);
    await expect(storedStorageDriver()).resolves.toBeNull();
  });
});

describe("PATCH /api/settings publicOriginReserveMb", () => {
  async function storedReserve(): Promise<number | undefined> {
    const settings = await db.settings.findFirst({
      select: { publicOriginReserveMb: true },
    });

    return settings?.publicOriginReserveMb;
  }

  async function storedQuota(): Promise<number | undefined> {
    const settings = await db.settings.findFirst({
      select: { mediaQuotaMb: true },
    });

    return settings?.mediaQuotaMb;
  }

  beforeEach(async () => {
    await setPublicOriginReserveMb(PUBLIC_ORIGIN_RESERVE_DEFAULT_MB);
  });

  afterEach(async () => {
    await resetMediaQuota();
  });

  it("saves a whole number of megabytes, including zero", async () => {
    const first = await PATCH(patch({ publicOriginReserveMb: "256" }));
    expect(first.status).toBe(200);
    await expect(storedReserve()).resolves.toBe(256);

    const zero = await PATCH(patch({ publicOriginReserveMb: 0 }));
    expect(zero.status).toBe(200);
    await expect(storedReserve()).resolves.toBe(0);
  });

  it("rejects a fractional, negative or missing value instead of defaulting", async () => {
    for (const value of ["1.5", -1, "", null]) {
      const response = await PATCH(patch({ publicOriginReserveMb: value }));

      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/whole number/i);
    }

    await expect(storedReserve()).resolves.toBe(
      PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
    );
  });

  it("refuses a reserve larger than the quota and keeps both unchanged", async () => {
    const response = await PATCH(
      patch({ mediaQuotaMb: 10, publicOriginReserveMb: 20 }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/inside the quota/i);
    await expect(storedQuota()).resolves.toBe(MEDIA_QUOTA_DEFAULT_MB);
    await expect(storedReserve()).resolves.toBe(
      PUBLIC_ORIGIN_RESERVE_DEFAULT_MB,
    );
  });

  it("accepts a reserve inside the quota", async () => {
    const response = await PATCH(
      patch({ mediaQuotaMb: 10, publicOriginReserveMb: 2 }),
    );

    expect(response.status).toBe(200);
    await expect(storedQuota()).resolves.toBe(10);
    await expect(storedReserve()).resolves.toBe(2);
  });
});

describe("PATCH /api/settings canonical URL", () => {
  const canonicalUrl = "https://canonical.example";
  const originalAuthUrl = process.env.BETTER_AUTH_URL;

  beforeEach(async () => {
    process.env.BETTER_AUTH_URL = canonicalUrl;
    await db.settings.updateMany({ data: { siteUrl: canonicalUrl } });
  });

  afterEach(async () => {
    if (originalAuthUrl === undefined) {
      delete process.env.BETTER_AUTH_URL;
    } else {
      process.env.BETTER_AUTH_URL = originalAuthUrl;
    }
    await db.settings.updateMany({ data: { siteUrl: null } });
  });

  it("refuses to move the canonical URL once it is recorded", async () => {
    const response = await PATCH(
      patch({ siteUrl: "https://another-site.example" }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/first run/i);

    const settings = await db.settings.findFirst({ select: { siteUrl: true } });
    expect(settings?.siteUrl).toBe(canonicalUrl);
  });

  it("refuses a write even when it sends the recorded value back", async () => {
    const response = await PATCH(patch({ siteUrl: canonicalUrl }));

    expect(response.status).toBe(400);

    const settings = await db.settings.findFirst({ select: { siteUrl: true } });
    expect(settings?.siteUrl).toBe(canonicalUrl);
  });

  it("records the canonical URL once when the Installation has none", async () => {
    await db.settings.updateMany({ data: { siteUrl: null } });

    const response = await PATCH(patch({ siteUrl: `${canonicalUrl}/` }));

    expect(response.status).toBe(200);

    const settings = await db.settings.findFirst({ select: { siteUrl: true } });
    expect(settings?.siteUrl).toBe(canonicalUrl);
  });

  it("refuses a first record that is not the auth origin", async () => {
    await db.settings.updateMany({ data: { siteUrl: null } });

    const response = await PATCH(
      patch({ siteUrl: "https://another-site.example" }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/BETTER_AUTH_URL/);

    const settings = await db.settings.findFirst({ select: { siteUrl: true } });
    expect(settings?.siteUrl).toBeNull();
  });
});

describe("PATCH /api/settings identity", () => {
  async function storedIdentity() {
    return db.settings.findFirstOrThrow({
      select: {
        contactEmail: true,
        locale: true,
        defaultCountry: true,
        organizationName: true,
        organizationFounder: true,
        organizationFoundingDate: true,
        organizationAddress: true,
        logoUrl: true,
      },
    });
  }

  let original: Awaited<ReturnType<typeof storedIdentity>>;
  let settingsId: string;

  beforeAll(async () => {
    const settings = await db.settings.findFirstOrThrow({
      select: { id: true },
    });
    settingsId = settings.id;
    original = await storedIdentity();
  });

  afterEach(async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: original,
    });
  });

  it("saves the identity, normalizing email, locale, country and logo", async () => {
    const response = await PATCH(
      patch({
        contactEmail: "  hello@example.com ",
        locale: "it-it",
        defaultCountry: " it ",
        organizationName: "  Acme  ",
        organizationFounder: " Ada Lovelace ",
        organizationFoundingDate: " 2023 ",
        organizationAddress: " Via Roma 1, 00100 Roma ",
        logoUrl: "/media/acme/logo/original",
      }),
    );

    expect(response.status).toBe(200);
    await expect(storedIdentity()).resolves.toEqual({
      contactEmail: "hello@example.com",
      locale: "it-IT",
      defaultCountry: "IT",
      organizationName: "Acme",
      organizationFounder: "Ada Lovelace",
      organizationFoundingDate: "2023",
      organizationAddress: "Via Roma 1, 00100 Roma",
      logoUrl: "/media/acme/logo/original",
    });
  });

  it("accepts a logo chosen from the media library, rendition manifest included", async () => {
    const key = "/media/default/123e4567-e89b-12d3-a456-426614174000/1/original";
    const widths = [128, 256, 360, 480, 720, 960, 1440, 1920];
    const logoUrl = buildMediaDeliveryUrl(key, {
      revision: 1,
      archived: false,
      renditions: widths.flatMap((width) =>
        (["webp", "avif"] as const).map((format) => ({
          url: `${key}?w=${width}&f=${format}`,
          width,
          format,
        })),
      ),
    });

    expect(logoUrl.length).toBeGreaterThan(2048);

    const response = await PATCH(patch({ logoUrl }));

    expect(response.status).toBe(200);
    await expect(storedIdentity()).resolves.toMatchObject({ logoUrl });
  });

  it("clears a field with an empty value", async () => {
    const response = await PATCH(
      patch({ contactEmail: "", locale: "", defaultCountry: "" }),
    );

    expect(response.status).toBe(200);
    await expect(storedIdentity()).resolves.toMatchObject({
      contactEmail: null,
      locale: null,
      defaultCountry: null,
    });
  });

  it("rejects an invalid email, locale or country without writing", async () => {
    for (const body of [
      { contactEmail: "not-an-email" },
      { locale: "not a locale" },
      { defaultCountry: "Italy" },
    ]) {
      const response = await PATCH(patch(body));

      expect(response.status).toBe(400);
    }

    await expect(storedIdentity()).resolves.toEqual(original);
  });
});

describe("PATCH /api/settings historyRetentionDays", () => {
  async function storedRetention(): Promise<number | undefined> {
    const settings = await db.settings.findFirst({
      select: { historyRetentionDays: true },
    });

    return settings?.historyRetentionDays;
  }

  afterEach(async () => {
    await db.settings.updateMany({ data: { historyRetentionDays: 30 } });
  });

  it("saves a whole number of days", async () => {
    const response = await PATCH(patch({ historyRetentionDays: "90" }));

    expect(response.status).toBe(200);
    await expect(storedRetention()).resolves.toBe(90);
  });

  it("rejects a fractional, zero or missing value instead of defaulting", async () => {
    for (const value of ["1.5", 0, -1, "", null]) {
      const response = await PATCH(patch({ historyRetentionDays: value }));

      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/whole number of days/i);
    }

    await expect(storedRetention()).resolves.toBe(30);
  });
});

describe("PATCH /api/settings robots", () => {
  async function storedRobots() {
    const settings = await db.settings.findFirst({
      select: { robots: true },
    });

    return settings?.robots;
  }

  afterEach(async () => {
    await db.settings.updateMany({ data: { robots: null } });
  });

  it("saves a validated crawl configuration", async () => {
    const response = await PATCH(
      patch({
        robots: {
          disallowRules: [" /private/ ", ""],
          aiCrawlerPolicy: "block",
          aiCrawlers: ["GPTBot", "GPTBot"],
          sitemapEnabled: false,
          extraBlock: "User-agent: MJ12bot\nDisallow: /",
        },
      }),
    );

    expect(response.status).toBe(200);
    await expect(storedRobots()).resolves.toEqual({
      disallowRules: ["/private/"],
      aiCrawlerPolicy: "block",
      aiCrawlers: ["GPTBot"],
      sitemapEnabled: false,
      extraBlock: "User-agent: MJ12bot\nDisallow: /",
    });
  });

  it("rejects an invalid extra block, naming the offending line", async () => {
    const response = await PATCH(
      patch({
        robots: {
          disallowRules: ["/private/"],
          aiCrawlerPolicy: "allow",
          aiCrawlers: ["GPTBot"],
          sitemapEnabled: true,
          extraBlock: "User-agent: MJ12bot\nNotADirective: /x",
        },
      }),
    );

    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error).toMatch(/line 2/i);
    expect(error).toMatch(/NotADirective/);
    await expect(storedRobots()).resolves.toBeNull();
  });

  it("rejects a disallow rule that is not a path", async () => {
    const response = await PATCH(
      patch({
        robots: {
          disallowRules: ["admin"],
          aiCrawlerPolicy: "allow",
          aiCrawlers: [],
          sitemapEnabled: true,
          extraBlock: "",
        },
      }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/admin/);
    await expect(storedRobots()).resolves.toBeNull();
  });
});
