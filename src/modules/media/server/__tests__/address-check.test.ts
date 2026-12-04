import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MediaType, StoredFileKind } from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import { getSettings } from "@/data/settings";

import { storedFileAddress } from "@/modules/media/lib/file-path";
import { HEAD as headMedia } from "@/app/media/[...path]/route";
import { HEAD as headFiles } from "@/app/files/[...path]/route";

import {
  addressCheckExitCode,
  checkMediaAddresses,
  formatAddressCheckReport,
  type AddressCheckRequest,
} from "../address-check";
import { createLocalStorageDriver } from "../storage/local";
import type { StorageDriver } from "../storage/types";

const storage = vi.hoisted(() => ({ root: "" as string }));

vi.mock("@/modules/media/server/storage", async (importOriginal) => {
  const original = await importOriginal<
    typeof import("@/modules/media/server/storage")
  >();
  return {
    ...original,
    getLocalStorageRoot: () => storage.root,
  };
});

interface SeenRequest {
  address: string;
  method: string;
  status: number;
  contentType: string | null;
}

/**
 * A real delivery request through the route this Installation serves. The
 * command sends the request; the test only supplies the transport, the way a
 * site answers over HTTP.
 */
function deliveryTransport(seen: SeenRequest[]): AddressCheckRequest {
  return async (url, init) => {
    const parsed = storedFileAddress(new URL(url).pathname);
    if (!parsed) throw new Error(`not a delivery address: ${url.pathname}`);

    const handler = parsed.area === "media" ? headMedia : headFiles;
    const response = await handler(
      new Request(url, init),
      { params: Promise.resolve({ path: parsed.key.split("/") }) },
    );

    seen.push({
      address: new URL(url).pathname,
      method: init?.method ?? "GET",
      status: response.status,
      contentType: response.headers.get("content-type"),
    });

    return response;
  };
}

/**
 * The router's trailing-slash hop: the canonical address answers a `308` to the
 * slashed twin, which answers `targetStatus`. Used where the router, not the
 * route handler, decides the first response.
 */
function slashedRedirectTransport(
  seen: string[],
  targetStatus: number,
): AddressCheckRequest {
  return async (url) => {
    const pathname = new URL(url).pathname;
    seen.push(pathname);

    if (!pathname.endsWith("/")) {
      return new Response(null, {
        status: 308,
        headers: { location: `${pathname}/` },
      });
    }

    return new Response(null, { status: targetStatus });
  };
}

describe("checkMediaAddresses", () => {
  let driver: StorageDriver;
  let mediaIds: string[];
  let fileIds: string[];

  beforeEach(async () => {
    storage.root = await mkdtemp(path.join(tmpdir(), "media-address-check-"));
    driver = createLocalStorageDriver({ root: storage.root });
    mediaIds = [];
    fileIds = [];
  });

  afterEach(async () => {
    if (mediaIds.length > 0) {
      await db.media.deleteMany({ where: { id: { in: mediaIds } } });
    }
    if (fileIds.length > 0) {
      await db.storedFile.deleteMany({ where: { id: { in: fileIds } } });
    }
    await rm(storage.root, { recursive: true, force: true });
  });

  async function createLocalMedia(key?: string) {
    const id = randomUUID();
    const storageKey = key ?? `default/${id}/1/original`;
    const bytes = new Uint8Array([1, 2, 3, 4]);

    await driver.put(storageKey, bytes, "image/png");

    const media = await db.media.create({
      data: {
        id,
        name: "Address check fixture",
        type: MediaType.IMAGE,
        revision: 1,
        storedFile: {
          create: {
            key: storageKey,
            driver: "local",
            contentType: "image/png",
            size: bytes.byteLength,
          },
        },
      },
      include: { storedFile: { select: { id: true } } },
    });

    mediaIds.push(media.id);

    return {
      key: storageKey,
      mediaId: media.id,
      storedFileId: media.storedFile!.id,
    };
  }

  async function createAttachmentFile() {
    const key = `attachments/${randomUUID()}/original`;
    await driver.put(key, new Uint8Array([5, 6, 7]), "text/plain");

    const file = await db.storedFile.create({
      data: {
        key,
        driver: "local",
        contentType: "text/plain",
        size: 3,
        kind: StoredFileKind.ATTACHMENT,
      },
    });

    fileIds.push(file.id);

    return { key, id: file.id };
  }

  it("requests every stored file on its canonical address and counts the successes", async () => {
    const media = await createLocalMedia();
    const attachment = await createAttachmentFile();
    const seen: SeenRequest[] = [];

    const report = await checkMediaAddresses({
      request: deliveryTransport(seen),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId, attachment.id],
    });

    expect(report).toEqual({
      origin: "http://localhost",
      files: 2,
      succeeded: 2,
      failed: 0,
      firstFailure: null,
    });

    expect(seen).toHaveLength(2);
    expect(seen).toEqual(
      expect.arrayContaining([
        {
          address: `/files/${attachment.key}`,
          method: "HEAD",
          status: 200,
          contentType: "text/plain",
        },
        {
          address: `/media/${media.key}`,
          method: "HEAD",
          status: 200,
          contentType: "image/png",
        },
      ]),
    );

    expect(addressCheckExitCode(report)).toBe(0);
    expect(formatAddressCheckReport(report)).toEqual([
      "origin: http://localhost",
      "files: 2",
      "succeeded: 2",
      "failed: 0",
      "first failure: none",
    ]);
  });

  it("walks every stored-file record when no filter is given", async () => {
    const media = await createLocalMedia();
    const attachment = await createAttachmentFile();
    const seen: SeenRequest[] = [];
    const expectedFiles = await db.storedFile.count();

    const report = await checkMediaAddresses({
      request: deliveryTransport(seen),
      origin: "http://localhost",
    });

    expect(report.files).toBe(expectedFiles);
    expect(seen.map((request) => request.address)).toEqual(
      expect.arrayContaining([
        `/media/${media.key}`,
        `/files/${attachment.key}`,
      ]),
    );
  });

  it("follows a same-origin redirect to the address that answers", async () => {
    const media = await createLocalMedia();
    const seen: string[] = [];

    const report = await checkMediaAddresses({
      request: slashedRedirectTransport(seen, 200),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    });

    expect(report).toEqual({
      origin: "http://localhost",
      files: 1,
      succeeded: 1,
      failed: 0,
      firstFailure: null,
    });
    expect(seen).toEqual([`/media/${media.key}`, `/media/${media.key}/`]);
  });

  it("counts a same-origin redirect whose target is missing as a failure", async () => {
    const media = await createLocalMedia();

    const report = await checkMediaAddresses({
      request: slashedRedirectTransport([], 404),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    });

    expect(report).toEqual({
      origin: "http://localhost",
      files: 1,
      succeeded: 0,
      failed: 1,
      firstFailure: {
        id: media.storedFileId,
        address: `/media/${media.key}`,
        status: 404,
      },
    });
    expect(addressCheckExitCode(report)).toBe(1);
  });

  it("counts a redirect without a target as a failure", async () => {
    const media = await createLocalMedia();

    const report = await checkMediaAddresses({
      request: async () => new Response(null, { status: 302 }),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    });

    expect(report.failed).toBe(1);
    expect(report.firstFailure?.status).toBeNull();
  });

  it("reports a same-origin redirect loop as a failure rather than an answer", async () => {
    const media = await createLocalMedia();

    const report = await checkMediaAddresses({
      request: async (url) =>
        new Response(null, {
          status: 308,
          headers: { location: new URL(url).pathname },
        }),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    });

    expect(report.failed).toBe(1);
    expect(report.firstFailure).toEqual({
      id: media.storedFileId,
      address: `/media/${media.key}`,
      status: null,
    });
    expect(addressCheckExitCode(report)).toBe(1);
  });

  it("reports a missing object as a failure and names it first", async () => {
    const id = randomUUID();
    const key = `default/${id}/1/original`;

    const media = await db.media.create({
      data: {
        id,
        name: "Missing object",
        type: MediaType.IMAGE,
        revision: 1,
        storedFile: {
          create: {
            key,
            driver: "local",
            contentType: "image/png",
          },
        },
      },
    });
    mediaIds.push(media.id);

    const stored = await db.storedFile.findUniqueOrThrow({
      where: { mediaId: media.id },
      select: { id: true },
    });
    const seen: SeenRequest[] = [];

    const report = await checkMediaAddresses({
      request: deliveryTransport(seen),
      origin: "http://localhost",
      storedFileIds: [stored.id],
    });

    expect(report).toEqual({
      origin: "http://localhost",
      files: 1,
      succeeded: 0,
      failed: 1,
      firstFailure: {
        id: stored.id,
        address: `/media/${key}`,
        status: 404,
      },
    });
    expect(seen).toHaveLength(1);
    expect(addressCheckExitCode(report)).toBe(1);
    expect(formatAddressCheckReport(report)).toContain(
      `first failure: ${stored.id} /media/${key} status=404`,
    );
  });

  it("reports a request that never answered as a failure rather than a crash", async () => {
    const media = await createLocalMedia();

    const report = await checkMediaAddresses({
      request: async () => {
        throw new Error("connection refused");
      },
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    });

    expect(report.failed).toBe(1);
    expect(report.firstFailure).toEqual({
      id: media.storedFileId,
      address: `/media/${media.key}`,
      status: null,
    });
    expect(formatAddressCheckReport(report).join("\n")).toContain(
      "status=no-response",
    );
    expect(addressCheckExitCode(report)).toBe(1);
  });

  it("uses the canonical URL recorded in settings when no origin is given", async () => {
    const settings = await getSettings();
    const originalSiteUrl = settings.siteUrl;
    const media = await createLocalMedia();

    try {
      await db.settings.update({
        where: { id: settings.id },
        data: { siteUrl: "https://canonical.test/" },
      });

      const seen: string[] = [];
      const report = await checkMediaAddresses({
        request: async (url) => {
          seen.push(new URL(url).origin);
          return new Response(null, { status: 200 });
        },
        storedFileIds: [media.storedFileId],
      });

      expect(report.origin).toBe("https://canonical.test");
      expect(seen).toEqual(["https://canonical.test"]);
    } finally {
      await db.settings.update({
        where: { id: settings.id },
        data: { siteUrl: originalSiteUrl },
      });
    }
  });

  it("refuses to check addresses when no canonical URL is recorded", async () => {
    const settings = await getSettings();
    const originalSiteUrl = settings.siteUrl;

    try {
      await db.settings.update({
        where: { id: settings.id },
        data: { siteUrl: null },
      });

      await expect(
        checkMediaAddresses({
          request: async () => new Response(null, { status: 200 }),
        }),
      ).rejects.toThrow(/canonical URL/i);
    } finally {
      await db.settings.update({
        where: { id: settings.id },
        data: { siteUrl: originalSiteUrl },
      });
    }
  });

  it("produces the same report when run twice", async () => {
    const media = await createLocalMedia();
    const options = {
      request: deliveryTransport([]),
      origin: "http://localhost",
      storedFileIds: [media.storedFileId],
    };

    const first = await checkMediaAddresses(options);
    const second = await checkMediaAddresses(options);

    expect(formatAddressCheckReport(second)).toEqual(
      formatAddressCheckReport(first),
    );
  });
});
