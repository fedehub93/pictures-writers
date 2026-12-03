import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";

import {
  checksumRepairExitCode,
  repairMediaChecksums,
} from "../repair-checksums";
import type { ResolvedStorageDriver } from "../storage/driver";
import { createLocalStorageDriver } from "../storage/local";
import type { StorageDriver } from "../storage/types";

function sha256(bytes: Uint8Array<ArrayBuffer>): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function createPng(
  width = 400,
  height = 300,
  compressionLevel?: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 20, g: 160, b: 80 },
    },
  })
    .png(compressionLevel === undefined ? {} : { compressionLevel })
    .toBuffer();

  return new Uint8Array(buffer);
}

describe("repairMediaChecksums", () => {
  let root: string;
  let local: StorageDriver;
  let active: ResolvedStorageDriver;
  let fileIds: string[];

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "media-checksums-"));
    local = createLocalStorageDriver({ root });
    active = { name: "local", driver: local };
    fileIds = [];
  });

  afterEach(async () => {
    if (fileIds.length > 0) {
      await db.storedFile.deleteMany({ where: { id: { in: fileIds } } });
    }
    await rm(root, { recursive: true, force: true });
  });

  async function createLocalFile({
    stored,
    checksum,
    contentType = "image/png",
    size,
  }: {
    stored: Uint8Array<ArrayBuffer>;
    checksum: string;
    contentType?: string | null;
    size?: number | null;
  }) {
    const key = `default/${randomUUID()}/1/original`;
    await local.put(key, stored, "image/png");

    const file = await db.storedFile.create({
      data: {
        key,
        driver: "local",
        remoteUrl: null,
        contentType,
        size: size === undefined ? stored.byteLength : size,
        checksum,
      },
    });

    fileIds.push(file.id);
    return { file, key, stored };
  }

  function repair(
    overrides: Partial<Parameters<typeof repairMediaChecksums>[0]> = {},
  ) {
    return repairMediaChecksums({
      active,
      env: { MEDIA_STORAGE_LOCAL_ROOT: root },
      fileIds,
      drivers: { local },
      ...overrides,
    });
  }

  it("rewrites the record from the bytes on the volume, and a dry run writes nothing", async () => {
    const stored = await createPng(400, 300, 9);
    const source = await createPng(400, 300, 1);
    const { file, key } = await createLocalFile({
      stored,
      checksum: sha256(source),
    });

    const preview = await repair({ dryRun: true });

    expect(preview).toMatchObject({
      scanned: 1,
      updated: 1,
      unchanged: 0,
      failed: [],
      dryRun: true,
    });
    expect(
      await db.storedFile.findUniqueOrThrow({ where: { id: file.id } }),
    ).toMatchObject({ checksum: sha256(source), size: stored.byteLength });

    const report = await repair();

    expect(report).toMatchObject({
      scanned: 1,
      updated: 1,
      unchanged: 0,
      failed: [],
      dryRun: false,
    });

    const repaired = await db.storedFile.findUniqueOrThrow({
      where: { id: file.id },
    });
    expect(repaired).toMatchObject({
      key,
      checksum: sha256(stored),
      size: stored.byteLength,
      contentType: "image/png",
    });

    // The second run finds the record already true: idempotence is the proof
    // the column now describes the object the record carries.
    const again = await repair();
    expect(again).toMatchObject({
      scanned: 1,
      updated: 0,
      unchanged: 1,
      failed: [],
    });
  });

  it("corrects a size and content type that disagree with the bytes", async () => {
    const stored = await createPng(320, 240, 9);
    const { file } = await createLocalFile({
      stored,
      checksum: sha256(await createPng(320, 240, 1)),
      contentType: "application/octet-stream",
      size: 12,
    });

    const report = await repair();

    expect(report.updated).toBe(1);
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { id: file.id } }),
    ).resolves.toMatchObject({
      contentType: "image/png",
      size: stored.byteLength,
      checksum: sha256(stored),
    });
  });

  it("reports a file whose bytes it cannot read and leaves it alone", async () => {
    const bytes = await createPng(200, 150, 6);
    const file = await db.storedFile.create({
      data: {
        key: `default/${randomUUID()}/1/original`,
        driver: "local",
        remoteUrl: null,
        contentType: "image/png",
        size: bytes.byteLength,
        checksum: sha256(bytes),
      },
    });
    fileIds.push(file.id);

    const report = await repair();

    expect(report).toMatchObject({ scanned: 1, updated: 0, unchanged: 0 });
    expect(report.failed).toEqual([
      {
        fileId: file.id,
        driver: "local",
        reason: "unreadable",
      },
    ]);
    expect(checksumRepairExitCode(report)).toBe(1);
    await expect(
      db.storedFile.findUniqueOrThrow({ where: { id: file.id } }),
    ).resolves.toMatchObject({
      checksum: sha256(bytes),
      size: bytes.byteLength,
    });
  });

  it("groups the report by the driver each record names", async () => {
    const stored = await createPng(400, 300, 9);
    const { file: localFile } = await createLocalFile({
      stored,
      checksum: sha256(stored),
      size: 12,
    });

    const report = await repair({ fileIds: [localFile.id] });

    expect(report.scanned).toBe(1);
    expect(report.drivers).toEqual([
      { driver: "local", scanned: 1, updated: 1, unchanged: 0, failed: 0 },
    ]);
  });
});
