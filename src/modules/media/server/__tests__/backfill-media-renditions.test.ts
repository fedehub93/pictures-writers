import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MediaType } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { resolveMediaImageSource } from "@/modules/media/lib/image-loader";
import { mediaDeliveryAddress } from "@/modules/media/lib/media-address";
import {
  MEDIA_MANIFEST_PARAM,
  decodeMediaManifest,
} from "@/modules/media/lib/manifest";
import { storedFilePath } from "@/modules/media/lib/file-path";
import type { MediaRendition } from "@/modules/media/types";

import { backfillMediaRenditions } from "../backfill-media-renditions";
import { archiveMedia, restoreMedia } from "../media-service";
import type {
  ResolvedStorageDriver,
  StorageEnvironment,
} from "../storage/driver";
import { createLocalStorageDriver } from "../storage/local";
import type { StorageDriver } from "../storage/types";

function sha256(bytes: Uint8Array<ArrayBuffer>): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function createPng(
  width = 1000,
  height = 600,
): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 30, g: 120, b: 200 },
    },
  })
    .png()
    .toBuffer();

  return new Uint8Array(buffer);
}

async function listFiles(root: string, directory = root): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(root, entryPath)));
    } else {
      files.push(path.relative(root, entryPath).split(path.sep).join("/"));
    }
  }

  return files.sort();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("backfillMediaRenditions", () => {
  let root: string;
  let localDriver: StorageDriver;
  let active: ResolvedStorageDriver;
  let env: StorageEnvironment;
  let mediaIds: string[];

  async function createMedia(data: {
    id?: string;
    /** The record's key. Kept as `key` for the pre-contraction callers. */
    key?: string | null;
    /** The record's provider address when absolute; a canonical one records none. */
    url?: string;
    type?: MediaType;
    /** The record's driver, unless `record` names one. */
    storageDriver?: string | null;
    renditions?: MediaRendition[] | null;
    /**
     * The stored-file record. The aliases above fill it when this is omitted;
     * `null` creates a Media with none.
     */
    record?: {
      key: string;
      driver: string;
      remoteUrl?: string | null;
      contentType?: string | null;
      size?: number | null;
      checksum?: string | null;
    } | null;
  }) {
    const fromAliases = data.key
      ? {
          key: data.key,
          driver: data.storageDriver ?? "local",
          remoteUrl: data.url && data.url.includes("://") ? data.url : null,
        }
      : null;
    const record = data.record === null ? null : (data.record ?? fromAliases);

    const media = await db.media.create({
      data: {
        ...(data.id ? { id: data.id } : {}),
        name: `Backfill renditions ${randomUUID()}`,
        type: data.type ?? MediaType.IMAGE,
        renditions: data.renditions
          ? (data.renditions as PrismaJson.MediaRenditions)
          : null,
        ...(record ? { storedFile: { create: record } } : {}),
      },
    });

    mediaIds.push(media.id);
    return media;
  }

  /** A row the local driver wrote: namespaced key, relative address. */
  async function createLocalImage(bytes: Uint8Array<ArrayBuffer>) {
    const id = randomUUID();
    const key = `default/${id}/1/original`;
    await localDriver.put(key, bytes, "image/png");

    const media = await createMedia({
      id,
      key,
      url: storedFilePath("MEDIA", key),
      storageDriver: "local",
      record: {
        key,
        driver: "local",
        contentType: "image/png",
        size: bytes.byteLength,
      },
    });

    return { media, key };
  }

  function run(
    options: Partial<Parameters<typeof backfillMediaRenditions>[0]> = {},
  ) {
    return backfillMediaRenditions({ active, env, mediaIds, ...options });
  }

  beforeEach(async () => {
    mediaIds = [];
    root = await mkdtemp(path.join(tmpdir(), "media-renditions-"));
    localDriver = createLocalStorageDriver({ root });
    active = { name: "local", driver: localDriver };
    env = { MEDIA_STORAGE_LOCAL_ROOT: root };
  });

  afterEach(async () => {
    if (mediaIds.length > 0) {
      await db.media.deleteMany({ where: { id: { in: mediaIds } } });
    }
    await rm(root, { recursive: true, force: true });
  });

  it("reads the source from the stored-file record and records the facts it learns", async () => {
    const bytes = await createPng(700, 420);
    const id = randomUUID();
    const recordKey = `default/${id}/1/original`;
    await localDriver.put(recordKey, bytes, "image/png");

    // The record is the only place the bytes are named; the run reads it and
    // writes back the facts it learned from them.
    await createMedia({
      id,
      record: {
        key: recordKey,
        driver: "local",
        contentType: "image/png",
        size: bytes.byteLength,
      },
    });

    const report = await run();

    expect(report).toMatchObject({ scanned: 1, processed: 1, failed: [] });

    const row = await db.media.findUniqueOrThrow({ where: { id } });
    const record = await db.storedFile.findUniqueOrThrow({
      where: { mediaId: id },
    });
    const written = await localDriver.get(recordKey);

    expect(row.metadata).toMatchObject({ width: 700, height: 420 });
    expect(record).toMatchObject({
      key: recordKey,
      driver: "local",
      remoteUrl: null,
      contentType: "image/png",
      checksum: sha256(written),
    });
    expect(record.checksum).not.toBe(sha256(bytes));
    expect(record.size).toBe(written.byteLength);
  });

  it("generates the ladder for a local image and keeps relative addresses", async () => {
    const { media, key } = await createLocalImage(await createPng());

    const report = await run();

    expect(report).toMatchObject({ scanned: 1, processed: 1, failed: [] });

    const row = await db.media.findUniqueOrThrow({
      where: { id: media.id },
      include: { storedFile: { select: { key: true } } },
    });
    const record = await db.storedFile.findUniqueOrThrow({
      where: { mediaId: media.id },
    });
    const manifest = row.renditions as MediaRendition[];
    const address = mediaDeliveryAddress(row);

    expect(record.key).toBe(key);
    expect(address.startsWith(`/media/${key}`)).toBe(true);
    expect(address).not.toContain("://");
    const delivered = decodeMediaManifest(
      new URL(address, "http://localhost").searchParams.get(
        MEDIA_MANIFEST_PARAM,
      ),
    );
    expect(
      delivered!.renditions.every((rendition) =>
        rendition.url.startsWith("/media/"),
      ),
    ).toBe(true);
    expect(resolveMediaImageSource(address, 720)).toBe(
      await localDriver.url(
        manifest.find(
          (rendition) => rendition.width === 720 && rendition.format === "avif",
        )!.key,
      ),
    );

    for (const rendition of manifest) {
      await expect(localDriver.get(rendition.key)).resolves.toBeDefined();
    }
  });

  it("can be run twice without creating new objects or touching processed rows", async () => {
    await createLocalImage(await createPng());

    const first = await run();
    const storedAfterFirst = await listFiles(root);

    const media = await db.media.findFirstOrThrow({
      where: { id: { in: mediaIds } },
    });

    const report = await run();
    const mediaAfterSecond = await db.media.findUniqueOrThrow({
      where: { id: media.id },
    });

    expect(first).toMatchObject({ scanned: 1, processed: 1, skipped: 0 });
    expect(report).toMatchObject({
      scanned: 1,
      processed: 0,
      skipped: 1,
      failed: [],
    });
    expect(await listFiles(root)).toEqual(storedAfterFirst);
    expect(mediaAfterSecond.renditions).toEqual(media.renditions);
    expect(mediaAfterSecond.updatedAt.getTime()).toBe(
      media.updatedAt.getTime(),
    );
  });

  it("lists pending work in dry-run without writing storage or the database", async () => {
    const { media: local } = await createLocalImage(await createPng());
    const before = await db.media.findUniqueOrThrow({
      where: { id: local.id },
      include: { storedFile: true },
    });
    const storedBefore = await listFiles(root);

    const report = await run({ dryRun: true });

    expect(report).toMatchObject({
      scanned: 1,
      processed: 0,
      skipped: 0,
      failed: [],
      dryRun: true,
    });
    expect(report.pending).toEqual([
      { mediaId: local.id, name: local.name },
    ]);

    const after = await db.media.findUniqueOrThrow({ where: { id: local.id } });
    expect(after.renditions).toBeNull();
    const afterLocal = await db.media.findUniqueOrThrow({
      where: { id: local.id },
      include: { storedFile: true },
    });
    expect(afterLocal.storedFile?.key).toBe(before.storedFile?.key);
    expect(afterLocal.storedFile?.remoteUrl).toBe(before.storedFile?.remoteUrl);
    expect(await listFiles(root)).toEqual(storedBefore);
  });

  it("reports an unavailable driver in a dry run without reading or writing", async () => {
    env = { MEDIA_STORAGE_LOCAL_ROOT: root };

    const { media: local } = await createLocalImage(await createPng());
    const unconfigured = await createMedia({
      key: `missing-${randomUUID()}`,
      url: "https://example.test/missing.png",
      storageDriver: "uploadthing",
    });
    const before = await db.media.findUniqueOrThrow({
      where: { id: local.id },
      include: { storedFile: true },
    });
    const storedBefore = await listFiles(root);

    const report = await run({ dryRun: true });

    expect(report).toMatchObject({
      scanned: 2,
      processed: 0,
      skipped: 0,
      dryRun: true,
    });
    expect(report.failed).toEqual([
      {
        mediaId: unconfigured.id,
        name: unconfigured.name,
        reason: 'unknown storage driver "uploadthing"',
      },
    ]);
    expect(report.pending.map((item) => item.mediaId).sort()).toEqual(
      [local.id, unconfigured.id].sort(),
    );

    const after = await db.media.findUniqueOrThrow({
      where: { id: local.id },
      include: { storedFile: true },
    });
    expect(after.storedFile?.key).toBe(before.storedFile?.key);
    expect(after.renditions).toBeNull();
    expect(await listFiles(root)).toEqual(storedBefore);
  });

  it("reports a row whose recorded driver is unavailable and keeps the run going", async () => {
    env = { MEDIA_STORAGE_LOCAL_ROOT: root };

    const localBytes = await createPng(800, 480);
    const { media: healthy } = await createLocalImage(localBytes);

    // The record names a driver this build no longer offers.
    const unconfiguredKey = `missing-${randomUUID()}`;
    const unconfigured = await createMedia({
      key: `stale-${randomUUID()}`,
      url: "https://example.test/missing.png",
      storageDriver: "local",
      record: { key: unconfiguredKey, driver: "uploadthing" },
    });

    const report = await run();

    expect(report.processed).toBe(1);
    expect(report.failed).toEqual([
      {
        mediaId: unconfigured.id,
        name: unconfigured.name,
        reason: 'unknown storage driver "uploadthing"',
      },
    ]);
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: healthy.id } }),
    ).resolves.toMatchObject({ key: `default/${healthy.id}/1/original` });
    await expect(
      db.media.findUniqueOrThrow({ where: { id: unconfigured.id } }),
    ).resolves.toMatchObject({ renditions: null });
  });

  it("reports a row with no stored-file record and keeps the run going", async () => {
    await createLocalImage(await createPng());
    const orphan = await createMedia({ record: null });

    const report = await run();

    expect(report.processed).toBe(1);
    expect(report.failed).toEqual([
      {
        mediaId: orphan.id,
        name: orphan.name,
        reason: "no stored-file record with a storage key",
      },
    ]);
    await expect(
      db.storedFile.findUnique({ where: { mediaId: orphan.id } }),
    ).resolves.toBeNull();
    await expect(
      db.media.findUniqueOrThrow({ where: { id: orphan.id } }),
    ).resolves.toMatchObject({ renditions: null });
  });

  it("reports an unreachable source and keeps processing the rest", async () => {
    const { media: healthy } = await createLocalImage(await createPng());
    const broken = await createMedia({
      key: `missing-${randomUUID()}`,
      url: "https://example.test/missing.png",
    });

    const report = await run();

    expect(report.processed).toBe(1);
    expect(report.pending).toHaveLength(
      report.processed + report.failed.length,
    );
    expect(report.failed).toEqual([
      {
        mediaId: broken.id,
        name: broken.name,
        reason: "source not found in storage",
      },
    ]);
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: healthy.id } }),
    ).resolves.toMatchObject({ key: `default/${healthy.id}/1/original` });
    await expect(
      db.media.findUniqueOrThrow({ where: { id: broken.id } }),
    ).resolves.toMatchObject({ renditions: null });
  });

  it("does not create storage objects when the source cannot be decoded", async () => {
    const brokenKey = `broken-${randomUUID()}`;
    await localDriver.put(brokenKey, new Uint8Array([1, 2, 3, 4]), "image/png");
    const media = await createMedia({
      key: brokenKey,
      url: storedFilePath("MEDIA", brokenKey),
    });

    const report = await run();

    expect(report.processed).toBe(0);
    expect(report.failed).toHaveLength(1);
    expect(report.failed[0]).toMatchObject({ mediaId: media.id });
    expect(await listFiles(root)).toEqual([brokenKey]);
    await expect(
      db.media.findUniqueOrThrow({
        where: { id: media.id },
        include: { storedFile: true },
      }),
    ).resolves.toMatchObject({
      renditions: null,
      storedFile: { key: brokenKey },
    });
  });

  it("keeps an archived image on its original until it is restored", async () => {
    const { media } = await createLocalImage(await createPng());
    await archiveMedia(media.id);

    await run();

    const archived = await db.media.findUniqueOrThrow({
      where: { id: media.id },
      include: { storedFile: { select: { key: true } } },
    });
    const manifest = archived.renditions as MediaRendition[];
    const originalUrl = await localDriver.url(archived.storedFile!.key);

    expect(resolveMediaImageSource(mediaDeliveryAddress(archived), 720)).toBe(
      originalUrl,
    );

    await restoreMedia(media.id);
    const restored = await db.media.findUniqueOrThrow({
      where: { id: media.id },
      include: { storedFile: { select: { key: true } } },
    });
    const avif720 = manifest.find(
      (rendition) => rendition.width === 720 && rendition.format === "avif",
    );

    expect(resolveMediaImageSource(mediaDeliveryAddress(restored), 720)).toBe(
      await localDriver.url(avif720!.key),
    );
  });

  it("bounds how many sources are read at once", async () => {
    for (let index = 0; index < 5; index += 1) {
      await createLocalImage(await createPng());
    }

    let activeReads = 0;
    let peak = 0;
    active = {
      name: "local",
      driver: {
        ...localDriver,
        get: async (key) => {
          activeReads += 1;
          peak = Math.max(peak, activeReads);
          try {
            await delay(25);
            return await localDriver.get(key);
          } finally {
            activeReads -= 1;
          }
        },
      },
    };

    const report = await run({ concurrency: 2 });

    expect(report.processed).toBe(5);
    expect(peak).toBeLessThanOrEqual(2);
  });

  it("ignores non-image media", async () => {
    const key = `uploads/${randomUUID()}`;
    await localDriver.put(key, new Uint8Array([1, 2, 3]), "application/pdf");
    const file = await createMedia({
      key,
      url: "https://example.test/brochure.pdf",
      type: MediaType.FILE,
    });

    const report = await run();

    expect(report.scanned).toBe(0);
    await expect(
      db.media.findUniqueOrThrow({
        where: { id: file.id },
        include: { storedFile: true },
      }),
    ).resolves.toMatchObject({
      renditions: null,
      storedFile: { key },
    });
  });
});
