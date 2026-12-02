import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MediaType } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { backfillMediaMetadata } from "../backfill-media-metadata";
import { createLocalStorageDriver } from "../storage/local";
import type {
  ResolvedStorageDriver,
  StorageEnvironment,
} from "../storage/driver";

function sha256(bytes: Uint8Array<ArrayBuffer>): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function createPng(
  width = 80,
  height = 40,
): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 20, g: 160, b: 80 },
    },
  })
    .png()
    .toBuffer();

  return new Uint8Array(buffer);
}

describe("backfillMediaMetadata", () => {
  let root: string;
  let active: ResolvedStorageDriver;
  let env: StorageEnvironment;
  let mediaIds: string[];

  async function createMedia(data: {
    type?: MediaType;
    /** The record's key. Kept as `key` for the pre-contraction callers. */
    key?: string | null;
    /** Ignored: the Media no longer stores an address. */
    url?: string;
    /** The record's driver, unless `record` names one. */
    storageDriver?: string | null;
    metadata?: PrismaJson.MediaMetadata;
    /** The record's content facts, unless `record` names them. */
    mimeType?: string;
    size?: number;
    checksum?: string;
    /** The stored-file record; `null` covers a row that has none. */
    record?: {
      key: string;
      driver: string;
      contentType?: string | null;
      size?: number | null;
      checksum?: string | null;
    } | null;
  }) {
    const record =
      data.record === null
        ? null
        : {
            key:
              data.record?.key ??
              data.key ??
              `default/${randomUUID()}/1/original`,
            driver: data.record?.driver ?? data.storageDriver ?? "local",
            contentType: data.record?.contentType ?? data.mimeType ?? null,
            size: data.record?.size ?? data.size ?? null,
            checksum: data.record?.checksum ?? data.checksum ?? null,
          };

    const media = await db.media.create({
      data: {
        name: `Backfill ${randomUUID()}`,
        type: data.type ?? MediaType.IMAGE,
        metadata: data.metadata ?? null,
        ...(record
          ? {
              storedFile: {
                create: record,
              },
            }
          : {}),
      },
    });

    mediaIds.push(media.id);
    return media;
  }

  function run(options: Partial<Parameters<typeof backfillMediaMetadata>[0]> = {}) {
    return backfillMediaMetadata({ active, env, mediaIds, ...options });
  }

  beforeEach(async () => {
    mediaIds = [];
    root = await mkdtemp(path.join(tmpdir(), "media-backfill-"));
    active = {
      name: "local",
      driver: createLocalStorageDriver({ root }),
    };
    env = { MEDIA_STORAGE_LOCAL_ROOT: root };
  });

  afterEach(async () => {
    if (mediaIds.length > 0) {
      await db.media.deleteMany({ where: { id: { in: mediaIds } } });
    }
    await rm(root, { recursive: true, force: true });
  });

  it("fills MIME type, size, dimensions, checksum and blur placeholder", async () => {
    const bytes = await createPng();
    const key = `media-${randomUUID()}/1/original`;
    await active.driver.put(key, bytes, "image/png");

    const media = await createMedia({ key, size: bytes.byteLength });

    const report = await run();

    expect(report).toMatchObject({
      scanned: 1,
      updated: 1,
      skipped: 0,
      failed: [],
      dryRun: false,
    });

    const updated = await db.media.findUniqueOrThrow({
      where: { id: media.id },
      include: { storedFile: true },
    });

    expect(updated.storedFile?.contentType).toBe("image/png");
    expect(updated.storedFile?.size).toBe(bytes.byteLength);
    expect(updated.storedFile?.checksum).toBe(sha256(bytes));
    expect(updated.metadata).toMatchObject({
      width: 80,
      height: 40,
    });
    expect(
      (updated.metadata as PrismaJson.MediaMetadata)?.blurDataURL,
    ).toMatch(/^data:image\/webp;base64,/);
  });

  it("reads and keeps true the stored-file record instead of the Media's storage columns", async () => {
    const bytes = await createPng(70, 30);
    const recordKey = `default/${randomUUID()}/1/original`;
    await active.driver.put(recordKey, bytes, "image/png");

    // The Media's own columns point at an object no driver here can read;
    // only the record names the bytes that actually exist.
    const media = await createMedia({
      key: `stale-${randomUUID()}`,
      url: `https://example.test/${randomUUID()}.png`,
      storageDriver: "uploadthing",
      record: { key: recordKey, driver: "local" },
    });

    const report = await run();

    expect(report).toMatchObject({ scanned: 1, updated: 1, failed: [] });
    await expect(
      db.media.findUniqueOrThrow({ where: { id: media.id } }),
    ).resolves.toMatchObject({
      metadata: expect.objectContaining({ width: 70, height: 30 }),
    });
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: media.id } }),
    ).resolves.toMatchObject({
      key: recordKey,
      driver: "local",
      contentType: "image/png",
      size: bytes.byteLength,
      checksum: sha256(bytes),
    });
  });

  it("fills the content facts of a record that carries none", async () => {
    const bytes = await createPng();
    const recordKey = `default/${randomUUID()}/1/original`;
    await active.driver.put(recordKey, bytes, "image/png");

    const media = await createMedia({
      metadata: {
        width: 80,
        height: 40,
        blurDataURL: "data:image/webp;base64,abc",
      },
      record: {
        key: recordKey,
        driver: "local",
        contentType: null,
        size: null,
        checksum: null,
      },
    });

    const report = await run();

    expect(report).toMatchObject({ scanned: 1, updated: 1, failed: [] });
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: media.id } }),
    ).resolves.toMatchObject({
      contentType: "image/png",
      size: bytes.byteLength,
      checksum: sha256(bytes),
    });
  });

  it("changes nothing when run again", async () => {
    const bytes = await createPng();
    const key = `media-${randomUUID()}/1/original`;
    await active.driver.put(key, bytes, "image/png");
    const media = await createMedia({
      key,
      record: { key, driver: "local" },
    });

    await run();
    const first = await db.media.findUniqueOrThrow({ where: { id: media.id } });

    const report = await run();
    const second = await db.media.findUniqueOrThrow({ where: { id: media.id } });

    expect(report).toMatchObject({ scanned: 1, updated: 0, skipped: 1 });
    expect(second.metadata).toEqual(first.metadata);
    expect(second.updatedAt.getTime()).toBe(first.updatedAt.getTime());
  });

  it("skips rows that already carry complete metadata", async () => {
    const media = await createMedia({
      key: `media-${randomUUID()}/1/original`,
      mimeType: "image/png",
      size: 123,
      checksum: "already-there",
      metadata: {
        width: 10,
        height: 20,
        blurDataURL: "data:image/png;base64,abc",
      },
    });

    const report = await run();

    expect(report).toMatchObject({ scanned: 1, updated: 0, skipped: 1 });
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: media.id } }),
    ).resolves.toMatchObject({ checksum: "already-there" });
  });

  it("reports an unreachable source and keeps processing the rest", async () => {
    const bytes = await createPng();
    const goodKey = `media-${randomUUID()}/1/original`;
    await active.driver.put(goodKey, bytes, "image/png");

    const healthy = await createMedia({ key: goodKey });
    const broken = await createMedia({
      key: `media-${randomUUID()}/1/original`,
    });

    const report = await run();

    expect(report.updated).toBe(1);
    expect(report.failed).toEqual([
      {
        mediaId: broken.id,
        name: broken.name,
        reason: "source not found in storage",
      },
    ]);
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: healthy.id } }),
    ).resolves.toMatchObject({ contentType: "image/png" });
  });

  it("reports a row whose recorded driver is unavailable and keeps the run going", async () => {
    // No provider credential here: a row that names the removed provider, and
    // one that names a future driver, are both unresolvable while the local
    // row still is.
    env = { MEDIA_STORAGE_LOCAL_ROOT: root };

    const bytes = await createPng();
    const localKey = `media-${randomUUID()}/1/original`;
    await active.driver.put(localKey, bytes, "image/png");
    const healthy = await createMedia({
      key: localKey,
      record: { key: localKey, driver: "local" },
    });

    const removedProviderKey = `media-${randomUUID()}/1/original`;
    const removedProvider = await createMedia({
      key: `stale-${randomUUID()}/1/original`,
      url: `https://example.test/${randomUUID()}.png`,
      storageDriver: "local",
      record: { key: removedProviderKey, driver: "uploadthing" },
    });
    const unknownKey = `media-${randomUUID()}/1/original`;
    const unknown = await createMedia({
      key: `stale-${randomUUID()}/1/original`,
      url: `https://example.test/${randomUUID()}.png`,
      storageDriver: "local",
      record: { key: unknownKey, driver: "s3" },
    });

    const report = await run();

    expect(report.updated).toBe(1);
    expect(report.failed).toEqual(
      expect.arrayContaining([
        {
          mediaId: removedProvider.id,
          name: removedProvider.name,
          reason: 'unknown storage driver "uploadthing"',
        },
        {
          mediaId: unknown.id,
          name: unknown.name,
          reason: 'unknown storage driver "s3"',
        },
      ]),
    );
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { mediaId: healthy.id } }),
    ).resolves.toMatchObject({ checksum: sha256(bytes) });
    await expect(
      db.storedFile.findUniqueOrThrow({
        where: { mediaId: removedProvider.id },
      }),
    ).resolves.toMatchObject({ contentType: null, checksum: null });
  });

  it("reports an image whose URL does not identify a storage object", async () => {
    const media = await createMedia({ record: null });

    const report = await run();

    expect(report.failed).toEqual([
      {
        mediaId: media.id,
        name: media.name,
        reason: "no stored-file record with a storage key",
      },
    ]);
  });

  it("ignores non-image media", async () => {
    const bytes = await createPng();
    const key = `media-${randomUUID()}/1/original`;
    await active.driver.put(key, bytes, "image/png");
    const file = await createMedia({ key, type: MediaType.FILE });

    const report = await run();

    expect(report.scanned).toBe(0);
    await expect(
      db.media.findUniqueOrThrow({ where: { id: file.id } }),
    ).resolves.toMatchObject({ metadata: null });
  });

  it("does not write in dry-run mode", async () => {
    const bytes = await createPng();
    const key = `media-${randomUUID()}/1/original`;
    await active.driver.put(key, bytes, "image/png");
    const media = await createMedia({ key });

    const report = await run({ dryRun: true });

    expect(report).toMatchObject({
      scanned: 1,
      updated: 1,
      failed: [],
      dryRun: true,
    });
    await expect(
      db.media.findUniqueOrThrow({
        where: { id: media.id },
        include: { storedFile: true },
      }),
    ).resolves.toMatchObject({
      metadata: null,
      storedFile: { contentType: null, size: null, checksum: null },
    });
  });
});
