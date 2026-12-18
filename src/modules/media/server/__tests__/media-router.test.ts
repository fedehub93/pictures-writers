import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The procedures only need the router builders, not the auth middleware. This
// mock swaps the permission procedures for plain ones so the round-trip can be
// exercised against the test database without a session.
vi.mock("@/trpc/init", async () => {
  const { initTRPC } = await import("@trpc/server");
  const superjson = (await import("superjson")).default;
  const t = initTRPC.create({ transformer: superjson });

  return {
    createTRPCRouter: t.router,
    createCallerFactory: t.createCallerFactory,
    baseProcedure: t.procedure,
    protectedProcedure: t.procedure,
    permissionProcedure: () => t.procedure,
  };
});

const storage = vi.hoisted(() => ({
  driver: undefined as StorageDriver | undefined,
}));

// `removeMany` resolves the storage driver through this module. Pointing it at
// a temporary local root keeps permanent deletion off the network while still
// asserting that the objects disappear with the row.
vi.mock("@/modules/media/server/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/media/server/storage")>()),
  resolveActiveStorageDriver: async () => ({
    driver: storage.driver,
    name: "local" as const,
  }),
}));

import { createCallerFactory } from "@/trpc/init";

import { MediaType, type Prisma } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { createLocalStorageDriver } from "@/modules/media/server/storage/local";
import type { StorageDriver } from "@/modules/media/server/storage/types";

import { mediaRouter } from "../procedures";

const createCaller = createCallerFactory(mediaRouter);

const mediaIds: string[] = [];
const folderIds: string[] = [];
const postRootIds: string[] = [];

let caller: ReturnType<typeof createCaller>;
let root: string;
let driver: StorageDriver;

beforeEach(async () => {
  mediaIds.length = 0;
  folderIds.length = 0;
  postRootIds.length = 0;

  root = await mkdtemp(path.join(tmpdir(), "media-router-"));
  driver = createLocalStorageDriver({ root });
  storage.driver = driver;

  caller = createCaller({ userId: "media-router-test", auth: { id: "media-router-test" } });
});

afterEach(async () => {
  if (postRootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: postRootIds } } });
  }
  if (mediaIds.length > 0) {
    await db.media.deleteMany({ where: { id: { in: mediaIds } } });
  }
  if (folderIds.length > 0) {
    await db.mediaFolder.deleteMany({ where: { id: { in: folderIds } } });
  }
  await rm(root, { recursive: true, force: true });

  mediaIds.length = 0;
  folderIds.length = 0;
  postRootIds.length = 0;
  storage.driver = undefined;
});

async function createMedia(
  overrides: Partial<Prisma.MediaUncheckedCreateInput> = {},
  file: Partial<Prisma.StoredFileUncheckedCreateInput> | null = {},
) {
  const id = overrides.id ?? randomUUID();
  const key = file?.key ?? `default/${id}/1/original`;
  const media = await db.media.create({
    data: {
      id,
      name: `Media ${randomUUID()}`,
      type: MediaType.IMAGE,
      ...overrides,
      ...(file
        ? {
            storedFile: {
              create: {
                key,
                driver: "local",
                remoteUrl: null,
                contentType: "image/png",
                size: 128,
                checksum: `checksum-${id}`,
                ...file,
              },
            },
          }
        : {}),
    },
  });

  mediaIds.push(media.id);
  return media;
}

async function createReferencingPost(mediaId: string) {
  const root = await db.postRoot.create({
    data: { slug: `post-${randomUUID()}` },
  });
  postRootIds.push(root.id);

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title: `Post ${randomUUID()}`,
      imageCoverId: mediaId,
    },
  });

  return version;
}

describe("mediaRouter", () => {
  describe("getMany", () => {
    it("reads the storage facts from the stored-file record", async () => {
      const media = await createMedia(
        { name: `Record ${randomUUID()}` },
        null,
      );
      await db.storedFile.create({
        data: {
          mediaId: media.id,
          key: `default/${media.id}/1/original`,
          driver: "local",
          contentType: "image/png",
          size: 4242,
          checksum: "record-checksum",
        },
      });

      const result = await caller.getMany({ search: media.name });
      const item = result.items.find((entry) => entry.id === media.id);

      expect(item).toMatchObject({
        key: `default/${media.id}/1/original`,
        url: `/media/default/${media.id}/1/original`,
        size: 4242,
        mimeType: "image/png",
        checksum: "record-checksum",
        storageDriver: "local",
      });
      expect(item).not.toHaveProperty("storedFile");
    });

    it("reports a Media with no record as having no storage facts", async () => {
      const media = await createMedia(
        { name: `No record ${randomUUID()}` },
        null,
      );

      const result = await caller.getMany({ search: media.name });

      expect(result.items[0]).toMatchObject({
        key: null,
        url: "",
        size: null,
        mimeType: null,
        checksum: null,
        storageDriver: null,
      });
    });

    it("defaults to page 1 with eight items", async () => {
      const marker = `Defaults ${randomUUID()}`;
      for (let index = 0; index < 9; index += 1) {
        await createMedia({ name: `${marker} ${index}` });
      }

      const result = await caller.getMany({ search: marker });

      expect(result.total).toBe(9);
      expect(result.totalPages).toBe(2);
      expect(result.items).toHaveLength(8);
    });

    it("returns the pagination envelope and the second page contents", async () => {
      const marker = `Paginated ${randomUUID()}`;
      const base = Date.now();
      const older = await createMedia({
        name: `${marker} older`,
        createdAt: new Date(base - 3000),
      });
      const middle = await createMedia({
        name: `${marker} middle`,
        createdAt: new Date(base - 2000),
      });
      const newer = await createMedia({
        name: `${marker} newer`,
        createdAt: new Date(base - 1000),
      });

      const first = await caller.getMany({
        page: 1,
        pageSize: 2,
        search: marker,
      });
      expect(first.total).toBe(3);
      expect(first.totalPages).toBe(2);
      expect(first.items.map((item) => item.id)).toEqual([
        newer.id,
        middle.id,
      ]);

      const second = await caller.getMany({
        page: 2,
        pageSize: 2,
        search: marker,
      });
      expect(second.total).toBe(3);
      expect(second.totalPages).toBe(2);
      expect(second.items.map((item) => item.id)).toEqual([older.id]);
    });

    it("searches by name without distinguishing case", async () => {
      const marker = `MiXeD CaSe ${randomUUID()}`;
      const match = await createMedia({ name: `Photo ${marker}` });
      await createMedia({ name: `Unrelated ${randomUUID()}` });

      const result = await caller.getMany({
        search: marker.toLowerCase(),
      });

      expect(result.total).toBe(1);
      expect(result.items[0]!.id).toBe(match.id);
    });

    it("filters by the active or archived view", async () => {
      const marker = `View ${randomUUID()}`;
      const active = await createMedia({ name: `${marker} active` });
      const archived = await createMedia({
        name: `${marker} archived`,
        archivedAt: new Date(),
      });

      const library = await caller.getMany({ search: marker });
      expect(library.items.map((item) => item.id)).toEqual([active.id]);

      const archivedView = await caller.getMany({
        search: marker,
        view: "archived",
      });
      expect(archivedView.items.map((item) => item.id)).toEqual([
        archived.id,
      ]);
    });

    it("orders by createdAt descending with the id as tiebreaker", async () => {
      const marker = `Order ${randomUUID()}`;
      const createdAt = new Date("2025-01-01T00:00:00.000Z");
      const prefix = `order-${randomUUID()}`;
      const alpha = await createMedia({
        id: `${prefix}-a`,
        name: `${marker} alpha`,
        createdAt,
      });
      const beta = await createMedia({
        id: `${prefix}-b`,
        name: `${marker} beta`,
        createdAt,
      });
      const gamma = await createMedia({
        id: `${prefix}-c`,
        name: `${marker} gamma`,
        createdAt,
      });

      const result = await caller.getMany({ search: marker, pageSize: 10 });

      expect(result.items.map((item) => item.id)).toEqual([
        alpha.id,
        beta.id,
        gamma.id,
      ]);
    });

    it("orders by name A to Z without distinguishing case", async () => {
      const marker = `Name sort ${randomUUID()}`;
      const zebra = await createMedia({ name: `${marker} Zebra` });
      const apple = await createMedia({ name: `${marker} apple` });
      const banana = await createMedia({ name: `${marker} Banana` });

      const result = await caller.getMany({
        search: marker,
        sort: "name",
        pageSize: 10,
      });

      // The shared marker sorts first; the tails prove the order is decided on
      // the lowercased name, not on the capital letters' byte values.
      expect(result.items.map((item) => item.id)).toEqual([
        apple.id,
        banana.id,
        zebra.id,
      ]);
    });

    it("counts the same rows the name order lists when the term holds a wildcard", async () => {
      const marker = `Wildcard sort ${randomUUID()}`;
      const cotton = await createMedia({ name: `${marker} 100% cotton` });
      await createMedia({ name: `${marker} unrelated` });

      // Prisma's `contains` does not escape `%`, so this term widens the
      // match; the name-ordered block must widen the same way or the header
      // count and the grid would describe different rows.
      const term = `${marker} 100%on`;
      const result = await caller.getMany({
        search: term,
        sort: "name",
        pageSize: 10,
      });

      expect(result.total).toBe(1);
      expect(result.items.map((item) => item.id)).toEqual([cotton.id]);
    });

    it("orders by size largest first and keeps unknown sizes last", async () => {
      const marker = `Size sort ${randomUUID()}`;
      const prefix = `size-${randomUUID()}`;
      const small = await createMedia(
        { id: `${prefix}-a`, name: `${marker} small` },
        { size: 100 },
      );
      const large = await createMedia(
        { id: `${prefix}-b`, name: `${marker} large` },
        { size: 900 },
      );
      // Equal sizes fall back to the id, so a block boundary is stable.
      const tieFirst = await createMedia(
        { id: `${prefix}-c`, name: `${marker} tie one` },
        { size: 500 },
      );
      const tieSecond = await createMedia(
        { id: `${prefix}-d`, name: `${marker} tie two` },
        { size: 500 },
      );
      const unknown = await createMedia(
        { id: `${prefix}-e`, name: `${marker} unknown` },
        null,
      );

      const result = await caller.getMany({
        search: marker,
        sort: "size",
        pageSize: 10,
      });

      expect(result.items.map((item) => item.id)).toEqual([
        large.id,
        tieFirst.id,
        tieSecond.id,
        small.id,
        unknown.id,
      ]);
    });

    it("keeps the name order stable across page boundaries", async () => {
      const marker = `Name pages ${randomUUID()}`;
      const created = [];
      for (const tail of ["delta", "alpha", "echo", "bravo", "charlie"]) {
        created.push(await createMedia({ name: `${marker} ${tail}` }));
      }

      const ids: string[] = [];
      for (const page of [1, 2, 3]) {
        const block = await caller.getMany({
          search: marker,
          sort: "name",
          page,
          pageSize: 2,
        });
        ids.push(...block.items.map((item) => item.id));
      }

      const byId = new Map(created.map((item) => [item.id, item.name]));
      expect(ids).toHaveLength(created.length);
      expect(new Set(ids).size).toBe(created.length);
      expect(ids.map((id) => byId.get(id))).toEqual([
        `${marker} alpha`,
        `${marker} bravo`,
        `${marker} charlie`,
        `${marker} delta`,
        `${marker} echo`,
      ]);
    });

    it("keeps the size order stable across page boundaries", async () => {
      const marker = `Size pages ${randomUUID()}`;
      const prefix = `size-pages-${randomUUID()}`;
      const rows = [
        { id: `${prefix}-a`, size: 500 },
        { id: `${prefix}-b`, size: 900 },
        { id: `${prefix}-c`, size: 500 },
        { id: `${prefix}-d`, size: 100 },
      ];
      for (const [index, row] of rows.entries()) {
        await createMedia(
          { id: row.id, name: `${marker} ${index}` },
          { size: row.size },
        );
      }

      const first = await caller.getMany({
        search: marker,
        sort: "size",
        page: 1,
        pageSize: 2,
      });
      const second = await caller.getMany({
        search: marker,
        sort: "size",
        page: 2,
        pageSize: 2,
      });

      // The equal 500-byte rows fall either side of the block boundary, so the
      // id tie-break is what keeps the order whole.
      expect([
        ...first.items.map((item) => item.id),
        ...second.items.map((item) => item.id),
      ]).toEqual([rows[1]!.id, rows[0]!.id, rows[2]!.id, rows[3]!.id]);
    });

    it("applies the chosen order inside a folder and while searching", async () => {
      const marker = `Scoped sort ${randomUUID()}`;
      const folder = await db.mediaFolder.create({
        data: { name: `${marker} folder` },
      });
      folderIds.push(folder.id);
      const zebra = await createMedia({
        name: `${marker} Zebra`,
        folderId: folder.id,
      });
      const apple = await createMedia({
        name: `${marker} apple`,
        folderId: folder.id,
      });
      const elsewhere = await createMedia({ name: `${marker} elsewhere` });

      const inFolder = await caller.getMany({
        folderId: folder.id,
        sort: "name",
        pageSize: 10,
      });
      expect(inFolder.items.map((item) => item.id)).toEqual([
        apple.id,
        zebra.id,
      ]);

      const search = await caller.getMany({
        search: marker,
        sort: "name",
        pageSize: 10,
      });
      expect(search.total).toBe(3);
      expect(search.items.map((item) => item.id)).toEqual([
        apple.id,
        elsewhere.id,
        zebra.id,
      ]);
    });

    it("carries no per-row usage count", async () => {
      const marker = `Usage ${randomUUID()}`;
      const used = await createMedia({ name: `${marker} used` });
      await createMedia({ name: `${marker} unused` });
      await createReferencingPost(used.id);

      const result = await caller.getMany({ search: marker, pageSize: 10 });

      expect(result.items).toHaveLength(2);
      for (const item of result.items) {
        expect(item).not.toHaveProperty("usageCount");
      }
    });

    it("rejects a page size above the limit", async () => {
      await expect(caller.getMany({ pageSize: 101 })).rejects.toThrow();
    });

    it("filters by Media type before paging and counts only matching rows", async () => {
      const marker = `Type filter ${randomUUID()}`;
      const imageIds: string[] = [];
      for (const tail of ["delta", "alpha", "charlie"]) {
        const image = await createMedia({
          name: `${marker} ${tail}`,
          type: MediaType.IMAGE,
        });
        imageIds.push(image.id);
      }
      const videoIds: string[] = [];
      for (const tail of ["bravo", "echo"]) {
        const video = await createMedia({
          name: `${marker} ${tail}`,
          type: MediaType.VIDEO,
        });
        videoIds.push(video.id);
      }

      const unfiltered = await caller.getMany({
        search: marker,
        pageSize: 2,
      });
      expect(unfiltered.total).toBe(5);
      expect(unfiltered.totalPages).toBe(3);
      expect(unfiltered.items).toHaveLength(2);

      const first = await caller.getMany({
        search: marker,
        type: MediaType.IMAGE,
        pageSize: 2,
      });
      expect(first.total).toBe(3);
      expect(first.totalPages).toBe(2);
      expect(first.items).toHaveLength(2);
      expect(first.items.every((item) => item.type === MediaType.IMAGE)).toBe(
        true,
      );

      const second = await caller.getMany({
        search: marker,
        type: MediaType.IMAGE,
        pageSize: 2,
        page: 2,
      });
      expect(second.total).toBe(3);
      expect(second.totalPages).toBe(2);
      expect(second.items).toHaveLength(1);
      expect(second.items[0]?.type).toBe(MediaType.IMAGE);

      const pagedIds = [...first.items, ...second.items].map((item) => item.id);
      expect(new Set(pagedIds)).toEqual(new Set(imageIds));
      expect(pagedIds.some((id) => videoIds.includes(id))).toBe(false);
    });

    it("applies the Media type filter to the name order too", async () => {
      const marker = `Type name ${randomUUID()}`;
      const zebra = await createMedia({
        name: `${marker} Zebra`,
        type: MediaType.IMAGE,
      });
      const apple = await createMedia({
        name: `${marker} apple`,
        type: MediaType.IMAGE,
      });
      await createMedia({
        name: `${marker} Banana`,
        type: MediaType.FILE,
      });

      const result = await caller.getMany({
        search: marker,
        type: MediaType.IMAGE,
        sort: "name",
        pageSize: 10,
      });

      expect(result.total).toBe(2);
      expect(result.totalPages).toBe(1);
      expect(result.items.map((item) => item.id)).toEqual([apple.id, zebra.id]);
    });

    it("rejects an unknown Media type filter", async () => {
      await expect(
        caller.getMany({ type: "NOT_A_TYPE" as never }),
      ).rejects.toThrow();
    });
  });

  describe("getMeta", () => {
    it("counts with the grid filters and reports quota and storage", async () => {
      const marker = `Meta ${randomUUID()}`;
      await createMedia({ name: `${marker} one` });
      await createMedia({ name: `${marker} two` });
      await createMedia({
        name: `${marker} archived`,
        archivedAt: new Date(),
      });

      const grid = await caller.getMany({ search: marker });
      const meta = await caller.getMeta({ search: marker });

      expect(meta.total).toBe(grid.total);
      expect(meta.total).toBe(2);
      expect(meta.quota.usedBytes).toBeGreaterThanOrEqual(0);
      expect(meta.quota.totalBytes).toBeGreaterThan(0);
      expect(meta.quota.percent).toBeGreaterThanOrEqual(0);
      expect(meta.storage.active).toBe("local");
      expect(meta.rehome.files).toBeGreaterThanOrEqual(0);
      expect(meta.rehome.bytes).toBeGreaterThanOrEqual(0);
      expect(meta.rehome.unknownFiles).toBeGreaterThanOrEqual(0);

      const archivedMeta = await caller.getMeta({
        search: marker,
        view: "archived",
      });
      expect(archivedMeta.total).toBe(1);
    });

    it("breaks storage usage down by Media type", async () => {
      const before = await caller.getMeta({});
      const beforeByType = new Map(
        before.byMediaType.map((usage) => [usage.type, usage]),
      );

      await createMedia(
        {
          type: MediaType.IMAGE,
          renditions: [
            { key: "a", width: 320, height: 200, bytes: 500, format: "webp" },
          ] as PrismaJson.MediaRenditions,
        },
        { size: 1000 },
      );
      await createMedia({ type: MediaType.VIDEO }, { size: 2000 });
      await createMedia({ type: MediaType.FILE }, { size: 4000 });
      // Archived Media keep counting: hiding a row does not free its bytes.
      await createMedia(
        {
          type: MediaType.FILE,
          archivedAt: new Date("2026-11-18T10:00:00Z"),
        },
        { size: 5000 },
      );

      const after = await caller.getMeta({});
      const delta = (type: MediaType) => {
        const beforeUsage = beforeByType.get(type);
        const afterUsage = after.byMediaType.find(
          (usage) => usage.type === type,
        );

        return {
          count: (afterUsage?.count ?? 0) - (beforeUsage?.count ?? 0),
          bytes: (afterUsage?.bytes ?? 0) - (beforeUsage?.bytes ?? 0),
        };
      };

      // Every type is reported in the library's listing order, including Audio,
      // which this library does not hold.
      expect(after.byMediaType.map((usage) => usage.type)).toEqual([
        MediaType.IMAGE,
        MediaType.VIDEO,
        MediaType.AUDIO,
        MediaType.FILE,
      ]);

      // The breakdown counts stored originals, not the renditions sharing their
      // Media's quota. Documents include the archived row.
      expect(delta(MediaType.IMAGE)).toEqual({ count: 1, bytes: 1000 });
      expect(delta(MediaType.VIDEO)).toEqual({ count: 1, bytes: 2000 });
      expect(delta(MediaType.AUDIO)).toEqual({ count: 0, bytes: 0 });
      expect(delta(MediaType.FILE)).toEqual({ count: 2, bytes: 9000 });

      // The total is the quota's figure, so the image's rendition is included.
      expect(after.quota.usedBytes - before.quota.usedBytes).toBe(12500);
      expect(after.quota.totalBytes).toBe(before.quota.totalBytes);
    });
  });

  describe("rehome", () => {
    it("previews the space the next move needs without writing", async () => {
      const plan = await caller.rehomePlan();

      expect(plan.target).toBe("local");
      expect(plan.files).toBe(
        await db.storedFile.count({ where: { driver: { not: "local" } } }),
      );
      expect(plan.bytes).toBeGreaterThanOrEqual(0);
      expect(plan.requiredBytes).toBeGreaterThanOrEqual(plan.bytes);
      expect(plan.unknownFiles).toBeGreaterThanOrEqual(0);
      expect(["ok", "warning", "refused"]).toContain(plan.level);
    });

    it("reports the idle state without starting a run", async () => {
      const status = await caller.rehomeStatus();

      expect(status).toEqual({
        status: "idle",
        target: null,
        total: 0,
        processed: 0,
        moved: 0,
        failed: 0,
        failures: [],
        bytesMoved: 0,
        abandoned: 0,
        startedAt: null,
        finishedAt: null,
        superseded: false,
        stopped: false,
        error: null,
      });
    });
  });

  describe("update", () => {
    it("changes only the name and the alt text", async () => {
      const media = await createMedia({
        name: `Original ${randomUUID()}`,
        altText: "Original alt text",
        revision: 3,
      });
      const before = await db.media.findUniqueOrThrow({
        where: { id: media.id },
        include: { storedFile: true },
      });

      // The extra keys are what the old mass-assignment update would have
      // written. The procedure must ignore them.
      const input = {
        id: media.id,
        name: "Renamed media",
        altText: "Updated alt text",
        url: "/media/hijacked",
        archivedAt: new Date(),
      } as { id: string; name: string; altText: string | null };

      const updated = await caller.update(input);
      expect(updated.name).toBe("Renamed media");
      expect(updated.altText).toBe("Updated alt text");

      const after = await db.media.findUniqueOrThrow({
        where: { id: media.id },
        include: { storedFile: true },
      });
      expect(after).toMatchObject({
        id: before.id,
        type: before.type,
        revision: before.revision,
        metadata: before.metadata,
        renditions: before.renditions,
        archivedAt: before.archivedAt,
        createdAt: before.createdAt,
      });
      expect(after.storedFile?.key).toBe(before.storedFile?.key);
      expect(after.storedFile?.driver).toBe(before.storedFile?.driver);
    });

    it("throws NOT_FOUND for an unknown Media", async () => {
      await expect(
        caller.update({ id: randomUUID(), name: "Nope" }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("archive and restore", () => {
    it("archives a list idempotently and moves the Media to the archived view", async () => {
      const marker = `Archive ${randomUUID()}`;
      const active = await createMedia({ name: `${marker} active` });
      const alreadyArchived = await createMedia({
        name: `${marker} archived`,
        archivedAt: new Date(),
      });

      expect(await caller.archive({ ids: [active.id] })).toBe(1);
      expect(await caller.archive({ ids: [active.id] })).toBe(0);
      expect(await caller.archive({ ids: [alreadyArchived.id] })).toBe(0);

      const library = await caller.getMany({ search: marker });
      expect(library.total).toBe(0);

      const archivedView = await caller.getMany({
        search: marker,
        view: "archived",
      });
      expect(archivedView.items.map((item) => item.id).sort()).toEqual(
        [active.id, alreadyArchived.id].sort(),
      );
    });

    it("restores a list idempotently and returns the Media to the library", async () => {
      const marker = `Restore ${randomUUID()}`;
      const archived = await createMedia({
        name: `${marker} archived`,
        archivedAt: new Date(),
      });
      const active = await createMedia({ name: `${marker} active` });

      expect(await caller.restore({ ids: [archived.id] })).toBe(1);
      expect(await caller.restore({ ids: [archived.id] })).toBe(0);
      expect(await caller.restore({ ids: [active.id] })).toBe(0);

      const library = await caller.getMany({ search: marker });
      expect(library.items.map((item) => item.id).sort()).toEqual(
        [archived.id, active.id].sort(),
      );
    });

    it("throws NOT_FOUND for an unknown Media", async () => {
      await expect(
        caller.archive({ ids: [randomUUID()] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        caller.restore({ ids: [randomUUID()] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("removeMany", () => {
    it("refuses an active Media", async () => {
      const media = await createMedia();

      await expect(
        caller.removeMany({ ids: [media.id] }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining("archived"),
      });

      await expect(
        db.media.findUnique({ where: { id: media.id } }),
      ).resolves.not.toBeNull();
    });

    it("refuses a referenced Media without naming a count", async () => {
      const media = await createMedia({ archivedAt: new Date() });
      await createReferencingPost(media.id);

      await expect(
        caller.removeMany({ ids: [media.id] }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining("still used by content"),
      });

      await expect(
        db.media.findUnique({ where: { id: media.id } }),
      ).resolves.not.toBeNull();
    });

    it("deletes the rows and the storage prefix when the Media is archived and unreferenced", async () => {
      const media = await createMedia({ archivedAt: new Date() });
      const key = `default/${media.id}/1/original`;
      await driver.put(key, new Uint8Array([1, 2, 3]), "image/png");

      expect(await caller.removeMany({ ids: [media.id] })).toMatchObject({
        deleted: 1,
        cleanup: [{ mediaId: media.id, status: "removed" }],
      });

      await expect(
        db.media.findUnique({ where: { id: media.id } }),
      ).resolves.toBeNull();
      await expect(driver.get(key)).rejects.toBeDefined();
    });

    it("throws NOT_FOUND for an unknown Media", async () => {
      await expect(
        caller.removeMany({ ids: [randomUUID()] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
