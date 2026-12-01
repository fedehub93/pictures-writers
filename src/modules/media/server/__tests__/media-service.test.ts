import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MediaType } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

vi.mock("@/shared/lib/revalidate-content", () => ({
  revalidateContent: vi.fn(),
}));

import { revalidateContent } from "@/shared/lib/revalidate-content";

import { MEDIA_RENDITION_WIDTHS } from "@/modules/media/lib/image-ladder.mjs";
import { resolveMediaImageSource } from "@/modules/media/lib/image-loader";
import {
  MEDIA_MANIFEST_PARAM,
  decodeMediaManifest,
  stripMediaManifest,
} from "@/modules/media/lib/manifest";
import type { MediaRendition } from "@/modules/media/types";

import {
  createMediaFromUpload,
  DuplicateMediaError,
  MediaNotFoundError,
  MediaProcessingError,
  replaceMediaFile,
  updateMedia,
} from "../media-service";
import { createLocalStorageDriver } from "../storage/local";
import {
  StorageObjectNotFoundError,
  type StorageDriver,
} from "../storage/types";
import { createFakeUploadThingApi } from "../storage/__tests__/fake-uploadthing";
import { createUploadThingStorageDriver } from "../storage/uploadthing";

async function createPng(
  width = 2000,
  height = 1200,
  background = { r: 20, g: 160, b: 80 },
  compressionLevel?: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background,
    },
  })
    .png(compressionLevel === undefined ? {} : { compressionLevel })
    .toBuffer();

  return new Uint8Array(buffer);
}

function sourceFor(key: string) {
  return {
    key,
    name: "Uploaded image",
    type: MediaType.IMAGE,
    altText: "Alt text",
  };
}

describe("createMediaFromUpload", () => {
  let root: string;
  let driver: StorageDriver;
  let mediaIds: string[];

  beforeEach(async () => {
    mediaIds = [];
    root = await mkdtemp(path.join(tmpdir(), "media-service-"));
    driver = createLocalStorageDriver({ root });
  });

  afterEach(async () => {
    if (mediaIds.length > 0) {
      await db.media.deleteMany({ where: { id: { in: mediaIds } } });
    }
    await rm(root, { recursive: true, force: true });
  });

  async function putSource(
    bytes: Uint8Array<ArrayBuffer>,
    target: StorageDriver = driver,
  ): Promise<string> {
    const key = `uploads/${randomUUID()}`;
    await target.put(key, bytes, "image/png");
    return key;
  }

  async function createMedia(
    key: string,
    options: { override?: boolean; target?: StorageDriver } = {},
  ) {
    const media = await createMediaFromUpload({
      driver: options.target ?? driver,
      storageDriver: "local",
      source: sourceFor(key),
      override: options.override,
    });

    mediaIds.push(media.id);
    return media;
  }

  it("writes the original and one object per ladder width and format", async () => {
    const bytes = await createPng();
    const key = await putSource(bytes);

    const media = await createMedia(key);
    const stored = await driver.get(media.key!);

    expect(media).toMatchObject({
      name: "Uploaded image",
      type: MediaType.IMAGE,
      mimeType: "image/png",
      revision: 1,
      altText: "Alt text",
      archivedAt: null,
      checksum: createHash("sha256").update(stored).digest("hex"),
    });
    expect(media.checksum).not.toBe(
      createHash("sha256").update(bytes).digest("hex"),
    );
    expect(media.key).toBe(`default/${media.id}/1/original`);
    expect(media.size).toBe(stored.byteLength);

    const row = await db.media.findUniqueOrThrow({ where: { id: media.id } });
    const manifest = row.renditions as MediaRendition[];

    expect(row.metadata).toMatchObject({ width: 1920, height: 1152 });
    expect(manifest).toHaveLength(MEDIA_RENDITION_WIDTHS.length * 2);
    expect(manifest.map((rendition) => rendition.key).sort()).toEqual(
      MEDIA_RENDITION_WIDTHS.flatMap((width) =>
        ["avif", "webp"].map(
          (format) => `default/${media.id}/1/${width}.${format}`,
        ),
      ).sort(),
    );

    for (const rendition of manifest) {
      const stored = await driver.get(rendition.key);

      expect(stored.byteLength).toBe(rendition.bytes);
      expect(rendition.height).toBeGreaterThan(0);
      expect(rendition.width).toBeLessThanOrEqual(1920);
    }

    await expect(driver.get(key)).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });

  it("delivers renditions immediately, without regenerating them", async () => {
    const bytes = await createPng();
    const key = await putSource(bytes);

    let puts = 0;
    const countingDriver: StorageDriver = {
      ...driver,
      put: async (target, data, contentType) => {
        puts += 1;
        await driver.put(target, data, contentType);
      },
    };

    const media = await createMedia(key, { target: countingDriver });
    const row = await db.media.findUniqueOrThrow({ where: { id: media.id } });
    const manifest = row.renditions as MediaRendition[];
    const putsAfterUpload = puts;

    expect(putsAfterUpload).toBe(manifest.length + 1);

    const avif960 = manifest.find(
      (rendition) => rendition.width === 960 && rendition.format === "avif",
    );
    const avif720 = manifest.find(
      (rendition) => rendition.width === 720 && rendition.format === "avif",
    );

    expect(avif960).toBeDefined();
    expect(avif720).toBeDefined();
    expect(resolveMediaImageSource(media.url, 960)).toBe(
      await driver.url(avif960!.key),
    );
    expect(resolveMediaImageSource(media.url, 900)).toBe(
      await driver.url(avif720!.key),
    );

    for (let index = 0; index < 5; index += 1) {
      resolveMediaImageSource(media.url, 720);
    }

    expect(puts).toBe(putsAfterUpload);
  });

  it("stores the canonical relative address for a remote upload and embeds the provider origin in the manifest", async () => {
    const fake = createFakeUploadThingApi();
    const remote = createUploadThingStorageDriver(fake.api, fake.fetch);
    const key = await putSource(await createPng(), remote);

    const media = await createMediaFromUpload({
      driver: remote,
      storageDriver: "uploadthing",
      source: sourceFor(key),
    });
    mediaIds.push(media.id);

    expect(stripMediaManifest(media.url)).toBe(`/media/${media.key}`);
    expect(media.url).not.toContain("://");

    const manifest = decodeMediaManifest(
      new URL(media.url, "http://localhost").searchParams.get(
        MEDIA_MANIFEST_PARAM,
      ),
    );

    expect(manifest?.renditions.length).toBeGreaterThan(0);
    for (const rendition of manifest!.renditions) {
      expect(rendition.url).toMatch(/^https:\/\/fake-app\.ufs\.sh\/f\//);
    }

    // The public site renders the rendition straight from the provider and
    // falls back to the canonical address, which the delivery route redirects.
    const avif960 = manifest!.renditions.find(
      (rendition) => rendition.width === 960 && rendition.format === "avif",
    );
    expect(resolveMediaImageSource(media.url, 960)).toBe(avif960!.url);
    expect(resolveMediaImageSource(media.url, 100)).toBe(`/media/${media.key}`);
  });

  it("generates the full ladder even for a source smaller than the widest rendition", async () => {
    const bytes = await createPng(300, 200);
    const key = await putSource(bytes);

    const media = await createMedia(key);
    const row = await db.media.findUniqueOrThrow({ where: { id: media.id } });
    const manifest = row.renditions as MediaRendition[];

    expect(manifest.map((rendition) => rendition.width).sort((a, b) => a - b))
      .toEqual(
        MEDIA_RENDITION_WIDTHS.flatMap((width) => [width, width]).sort(
          (a, b) => a - b,
        ),
      );
  });

  it("refuses a duplicate checksum and points at the existing Media", async () => {
    const bytes = await createPng(400, 300);
    const first = await createMedia(await putSource(bytes));
    const secondKey = await putSource(bytes);

    const error = await createMedia(secondKey).catch((reason) => reason);

    expect(error).toBeInstanceOf(DuplicateMediaError);
    expect((error as DuplicateMediaError).existing.id).toBe(first.id);
    await expect(
      db.storedFile.count({ where: { checksum: first.checksum! } }),
    ).resolves.toBe(1);
  });

  it("refuses a re-upload of a picture it already holds even when the source encoding differs", async () => {
    const firstSource = await createPng(400, 300, undefined, 1);
    const first = await createMedia(await putSource(firstSource));
    const secondSource = await createPng(400, 300, undefined, 6);
    const sha256 = (value: Uint8Array<ArrayBuffer>) =>
      createHash("sha256").update(value).digest("hex");

    // The two uploads are different bytes of the same picture; normalisation
    // makes them the same stored original, which is what the record describes.
    expect(sha256(secondSource)).not.toBe(sha256(firstSource));

    const error = await createMedia(await putSource(secondSource)).catch(
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(DuplicateMediaError);
    expect((error as DuplicateMediaError).existing.id).toBe(first.id);
  });

  it("refuses a re-upload of an adopted picture whose original was never normalised", async () => {
    const raw = await createPng(400, 300, undefined, 1);
    const key = `default/${randomUUID()}/1/original`;
    await driver.put(key, raw, "image/png");

    const adopted = await db.media.create({
      data: {
        name: "Adopted picture",
        type: MediaType.IMAGE,
        storedFile: {
          create: {
            key,
            driver: "local",
            contentType: "image/png",
            size: raw.byteLength,
            checksum: createHash("sha256").update(raw).digest("hex"),
          },
        },
      },
    });
    mediaIds.push(adopted.id);

    const error = await createMedia(await putSource(raw)).catch(
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(DuplicateMediaError);
    expect((error as DuplicateMediaError).existing.id).toBe(adopted.id);
  });

  it("does not warn about a duplicate that is archived", async () => {
    const bytes = await createPng(400, 300);
    const archived = await createMedia(await putSource(bytes));
    await db.media.update({
      where: { id: archived.id },
      data: { archivedAt: new Date() },
    });

    const media = await createMedia(await putSource(bytes));

    expect(media.id).not.toBe(archived.id);
  });

  it("creates a second row with its own storage keys when overriding", async () => {
    const bytes = await createPng(400, 300);
    const first = await createMedia(await putSource(bytes));
    const overrideKey = await putSource(bytes);

    const second = await createMedia(overrideKey, { override: true });

    expect(second.id).not.toBe(first.id);
    expect(second.key).toBe(`default/${second.id}/1/original`);
    expect(second.key).not.toBe(first.key);
    expect(second.checksum).toBe(first.checksum);
    await expect(
      db.storedFile.count({ where: { checksum: first.checksum! } }),
    ).resolves.toBe(2);
  });

  it("leaves no Media and no stored objects when processing fails", async () => {
    const bytes = await createPng();
    const key = await putSource(bytes);
    let prefix = "";

    const failingDriver: StorageDriver = {
      ...driver,
      put: async (target, data, contentType) => {
        if (target.includes("/360.avif")) throw new Error("simulated boom");
        await driver.put(target, data, contentType);
      },
      deletePrefix: async (value) => {
        prefix = value;
        return driver.deletePrefix(value);
      },
    };

    const error = await createMedia(key, { target: failingDriver }).catch(
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(MediaProcessingError);
    expect(prefix).toMatch(/^default\/[0-9a-f-]+\/$/);

    const failedMediaId = prefix.split("/")[1];
    await expect(
      db.media.count({ where: { id: failedMediaId } }),
    ).resolves.toBe(0);
    await expect(
      db.storedFile.count({ where: { mediaId: failedMediaId } }),
    ).resolves.toBe(0);
    await expect(driver.deletePrefix(prefix)).resolves.toBe(0);
  });

  it("reports an unreadable source without creating a row", async () => {
    const key = `uploads/${randomUUID()}`;

    const error = await createMedia(key).catch((reason) => reason);

    expect(error).toBeInstanceOf(MediaProcessingError);
    await expect(db.media.count({ where: { storedFile: null } })).resolves.toBe(0);
  });

  it.each([
    [MediaType.FILE, "application/pdf"],
    [MediaType.AUDIO, "audio/mpeg"],
    [MediaType.VIDEO, "video/mp4"],
  ])(
    "stores a %s uploaded through the transport under its own revision",
    async (type, mimeType) => {
      const bytes = new Uint8Array([4, 5, 6, 7, 8, 9]);
      const sourceKey = `tmp/${randomUUID()}`;
      await driver.put(sourceKey, bytes, mimeType);

      const media = await createMediaFromUpload({
        driver,
        storageDriver: "local",
        source: {
          key: sourceKey,
          name: "Download",
          type,
          mimeType,
        },
      });
      mediaIds.push(media.id);

      expect(media).toMatchObject({
        key: `default/${media.id}/1/original`,
        url: `/media/default/${media.id}/1/original`,
        type,
        mimeType,
        storageDriver: "local",
        size: bytes.byteLength,
        revision: 1,
      });
      expect(media.checksum).toBeTruthy();

      await expect(driver.get(media.key!)).resolves.toEqual(bytes);
      await expect(driver.get(sourceKey)).rejects.toBeInstanceOf(
        StorageObjectNotFoundError,
      );

      const row = await db.media.findUniqueOrThrow({ where: { id: media.id } });
      expect(row.renditions).toBeNull();
    },
  );
});

describe("replaceMediaFile", () => {
  let root: string;
  let driver: StorageDriver;
  let mediaIds: string[];

  beforeEach(async () => {
    mediaIds = [];
    root = await mkdtemp(path.join(tmpdir(), "media-replace-"));
    driver = createLocalStorageDriver({ root });
  });

  afterEach(async () => {
    if (mediaIds.length > 0) {
      await db.media.deleteMany({ where: { id: { in: mediaIds } } });
    }
    await rm(root, { recursive: true, force: true });
  });

  async function putSource(
    bytes: Uint8Array<ArrayBuffer>,
    target: StorageDriver = driver,
    contentType = "image/png",
  ): Promise<string> {
    const key = `uploads/${randomUUID()}`;
    await target.put(key, bytes, contentType);
    return key;
  }

  async function createImageMedia(key: string) {
    const media = await createMediaFromUpload({
      driver,
      storageDriver: "local",
      source: sourceFor(key),
    });
    mediaIds.push(media.id);
    return media;
  }

  function replace(mediaId: string, key: string, target: StorageDriver = driver) {
    return replaceMediaFile({
      driver: target,
      storageDriver: "local",
      mediaId,
      source: { key, mimeType: "image/png" },
      // The suites never resolve a provider: an unconfigured UploadThing is
      // enough to prove cleanup follows the row.
      env: {},
    });
  }

  it("bumps the revision, writes new keys and removes the previous prefix", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const before = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const previousManifest = before.renditions as MediaRendition[];
    const previousRenditionKeys = previousManifest.map((rendition) => rendition.key);

    const replacementBytes = await createPng(1200, 800, {
      r: 210,
      g: 40,
      b: 60,
    });
    const { media, previousRevisionCleanup } = await replace(
      first.id,
      await putSource(replacementBytes),
    );

    expect(media.id).toBe(first.id);
    expect(media.name).toBe("Uploaded image");
    expect(media.altText).toBe("Alt text");
    expect(media.revision).toBe(2);
    expect(media.key).toBe(`default/${first.id}/2/original`);
    expect(media.size).toBe((await driver.get(media.key!)).byteLength);
    expect(previousRevisionCleanup).toBe("removed");

    const row = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const manifest = row.renditions as MediaRendition[];

    expect(media.checksum).toBe(
      createHash("sha256")
        .update(await driver.get(media.key!))
        .digest("hex"),
    );
    expect(manifest).toHaveLength(MEDIA_RENDITION_WIDTHS.length * 2);
    expect(
      manifest.every((rendition) => rendition.key.startsWith(`default/${first.id}/2/`)),
    ).toBe(true);

    for (const key of previousRenditionKeys) {
      await expect(driver.get(key)).rejects.toBeInstanceOf(
        StorageObjectNotFoundError,
      );
    }
    await expect(driver.get(first.key!)).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });

  it("keeps the stored-file record on the revision the Media now serves", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const replacementBytes = await createPng(1200, 800, {
      r: 210,
      g: 40,
      b: 60,
    });

    const { media } = await replace(
      first.id,
      await putSource(replacementBytes),
    );

    const file = await db.storedFile.findUniqueOrThrow({
      where: { mediaId: first.id },
    });
    expect(file).toMatchObject({
      key: media.key,
      driver: "local",
      remoteUrl: null,
      contentType: "image/png",
      size: media.size,
      checksum: media.checksum,
    });
    expect(file.key).toBe(`default/${first.id}/2/original`);
  });

  it("keeps delivering the new revision through the same Media", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const { media } = await replace(
      first.id,
      await putSource(await createPng(1200, 800, { r: 210, g: 40, b: 60 })),
    );
    const row = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const manifest = row.renditions as MediaRendition[];
    const rendition = manifest.find(
      (entry) => entry.width === 720 && entry.format === "avif",
    );

    expect(resolveMediaImageSource(media.url, 720)).toBe(
      await driver.url(rendition!.key),
    );
  });

  it("keeps content references pointing at the same Media", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const seo = await db.seo.create({
      data: {
        title: "Referencing content",
        version: 1,
        ogTwitterImageId: first.id,
      },
    });

    try {
      const replaced = await replace(
        first.id,
        await putSource(await createPng(1200, 800, { r: 210, g: 40, b: 60 })),
      );
      const after = await db.seo.findUniqueOrThrow({ where: { id: seo.id } });

      expect(replaced.media.id).toBe(first.id);
      expect(after.ogTwitterImageId).toBe(first.id);
    } finally {
      await db.seo.delete({ where: { id: seo.id } });
    }
  });

  it("leaves the previous revision intact and delivered when the replacement fails", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const before = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const previousManifest = before.renditions as MediaRendition[];

    const failingDriver: StorageDriver = {
      ...driver,
      put: async (target, data, contentType) => {
        if (target.startsWith(`default/${first.id}/2/`) && target.includes("/360.avif")) {
          throw new Error("simulated boom");
        }
        await driver.put(target, data, contentType);
      },
    };

    const error = await replace(
      first.id,
      await putSource(await createPng(1200, 800, { r: 210, g: 40, b: 60 })),
      failingDriver,
    ).catch((reason) => reason);

    expect(error).toBeInstanceOf(MediaProcessingError);

    const row = await db.media.findUniqueOrThrow({
      where: { id: first.id },
      include: { storedFile: true },
    });
    expect(row.revision).toBe(1);
    expect(row.storedFile?.key).toBe(first.key);
    expect(row.storedFile?.remoteUrl).toBeNull();
    expect(row.renditions).toEqual(before.renditions);

    await expect(driver.get(first.key!)).resolves.toBeDefined();
    for (const rendition of previousManifest) {
      await expect(driver.get(rendition.key)).resolves.toBeDefined();
    }
    await expect(
      driver.deletePrefix(`default/${first.id}/2/`),
    ).resolves.toBe(0);
  });

  it("cleans the previous revision through the driver recorded on the file", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const before = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const previousManifest = before.renditions as MediaRendition[];

    const { previousRevisionCleanup } = await replace(
      first.id,
      await putSource(await createPng(1200, 800, { r: 210, g: 40, b: 60 })),
    );

    expect(previousRevisionCleanup).toBe("removed");
    await expect(driver.get(first.key!)).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
    for (const rendition of previousManifest) {
      await expect(driver.get(rendition.key)).rejects.toBeInstanceOf(
        StorageObjectNotFoundError,
      );
    }
  });

  it("succeeds and reports a cleanup failure when the previous revision cannot be removed", async () => {
    const first = await createImageMedia(await putSource(await createPng()));
    const before = await db.media.findUniqueOrThrow({ where: { id: first.id } });
    const previousPrefix = `default/${first.id}/1/`;

    const failingCleanupDriver: StorageDriver = {
      ...driver,
      deletePrefix: async (prefix) => {
        if (prefix === previousPrefix) {
          throw new Error("simulated cleanup failure");
        }
        return driver.deletePrefix(prefix);
      },
    };

    const { media, previousRevisionCleanup } = await replace(
      first.id,
      await putSource(await createPng(1200, 800, { r: 210, g: 40, b: 60 })),
      failingCleanupDriver,
    );

    // The new revision is served and recorded; the old bytes stay behind and
    // the outcome says so. A cleanup hiccup never fails the replace.
    expect(previousRevisionCleanup).toBe("failed");
    expect(media).toMatchObject({
      id: first.id,
      revision: 2,
      key: `default/${first.id}/2/original`,
    });
    await expect(driver.get(media.key!)).resolves.toBeDefined();
    await expect(driver.get(first.key!)).resolves.toBeDefined();

    const file = await db.storedFile.findUniqueOrThrow({
      where: { mediaId: first.id },
    });
    expect(file.key).toBe(media.key);
  });

  it("rejects an unknown Media without writing anything", async () => {
    const mediaId = randomUUID();

    await expect(
      replace(mediaId, await putSource(await createPng())),
    ).rejects.toBeInstanceOf(MediaNotFoundError);

    await expect(driver.deletePrefix(`default/${mediaId}/`)).resolves.toBe(0);
  });

  it("replaces a non-image file without generating renditions", async () => {
    const oldBytes = new Uint8Array([1, 2, 3, 4]);
    const media = await createMediaFromUpload({
      driver,
      storageDriver: "local",
      source: {
        key: await putSource(oldBytes, driver, "application/pdf"),
        name: "Brochure.pdf",
        type: MediaType.FILE,
        mimeType: "application/pdf",
        altText: null,
      },
    });
    mediaIds.push(media.id);

    const newBytes = new Uint8Array([9, 8, 7, 6, 5, 4, 3]);
    const { media: replaced } = await replaceMediaFile({
      driver,
      storageDriver: "local",
      mediaId: media.id,
      source: {
        key: await putSource(newBytes, driver, "application/pdf"),
        mimeType: "application/pdf",
      },
      env: {},
    });

    expect(replaced).toMatchObject({
      id: media.id,
      type: MediaType.FILE,
      revision: 2,
      key: `default/${media.id}/2/original`,
      size: newBytes.byteLength,
      mimeType: "application/pdf",
      checksum: createHash("sha256").update(newBytes).digest("hex"),
    });

    const row = await db.media.findUniqueOrThrow({ where: { id: media.id } });
    expect(row.renditions).toBeNull();
    expect(new Uint8Array(await driver.get(replaced.key!))).toEqual(newBytes);
    await expect(driver.get(media.key!)).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });

  it("reports the cleanup as skipped when the previous provider is not configured", async () => {
    const mediaId = randomUUID();
    const legacy = await db.media.create({
      data: {
        id: mediaId,
        name: "Legacy provider document",
        type: MediaType.FILE,
        revision: 1,
        storedFile: {
          create: {
            key: "legacy-flat-key",
            driver: "uploadthing",
            remoteUrl: "https://old-provider.example/f/legacy-flat-key",
            contentType: "application/pdf",
            size: 12,
          },
        },
      },
    });
    mediaIds.push(legacy.id);

    const bytes = new Uint8Array([5, 4, 3, 2, 1]);
    const { media, previousRevisionCleanup } = await replaceMediaFile({
      driver,
      storageDriver: "local",
      mediaId,
      source: {
        key: await putSource(bytes, driver, "application/pdf"),
        mimeType: "application/pdf",
      },
      // No UploadThing token: the row's driver cannot be reached, but that
      // must not block the replace.
      env: {},
    });

    expect(previousRevisionCleanup).toBe("skipped");
    expect(media).toMatchObject({
      id: mediaId,
      revision: 2,
      storageDriver: "local",
      key: `default/${mediaId}/2/original`,
    });
    expect(new Uint8Array(await driver.get(media.key!))).toEqual(bytes);
  });

  it("reports the cleanup as skipped for a driver this build does not know", async () => {
    const mediaId = randomUUID();
    const unknown = await db.media.create({
      data: {
        id: mediaId,
        name: "Future driver document",
        type: MediaType.FILE,
        revision: 1,
        storedFile: {
          create: {
            key: "s3/future-original",
            driver: "s3",
            remoteUrl: "https://unsupported.example/future-original",
            contentType: "application/pdf",
            size: 12,
          },
        },
      },
    });
    mediaIds.push(unknown.id);

    const bytes = new Uint8Array([6, 6, 6]);
    const { media, previousRevisionCleanup } = await replaceMediaFile({
      driver,
      storageDriver: "local",
      mediaId,
      source: {
        key: await putSource(bytes, driver, "application/pdf"),
        mimeType: "application/pdf",
      },
      env: {},
    });

    // An unknown name is not a reason to guess at a driver: the previous
    // object stays put and the replace still succeeds.
    expect(previousRevisionCleanup).toBe("skipped");
    expect(media).toMatchObject({
      id: mediaId,
      revision: 2,
      storageDriver: "local",
    });
    expect(new Uint8Array(await driver.get(media.key!))).toEqual(bytes);
  });
});

describe("updateMedia", () => {
  let mediaId: string;

  beforeEach(async () => {
    vi.mocked(revalidateContent).mockClear();

    const media = await db.media.create({
      data: {
        name: "Alt text change",
        type: MediaType.IMAGE,
        altText: "Before",
      },
      select: { id: true },
    });

    mediaId = media.id;
  });

  afterEach(async () => {
    await db.media.delete({ where: { id: mediaId } });
  });

  it("revalidates the published content when the alt text changes", async () => {
    const updated = await updateMedia({
      id: mediaId,
      name: "Alt text change",
      altText: "After",
    });

    expect(updated.altText).toBe("After");
    expect(revalidateContent).toHaveBeenCalledWith("all");
  });

  it("leaves the published content alone when only the name changes", async () => {
    const updated = await updateMedia({
      id: mediaId,
      name: "Renamed only",
      altText: "Before",
    });

    expect(updated.name).toBe("Renamed only");
    expect(revalidateContent).not.toHaveBeenCalled();
  });

  it("keeps the stored alt text when the edit omits it", async () => {
    const updated = await updateMedia({ id: mediaId, name: "Renamed only" });

    expect(updated.altText).toBe("Before");
    expect(revalidateContent).not.toHaveBeenCalled();
  });
});
