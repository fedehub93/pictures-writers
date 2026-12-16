import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
  pageFindMany: vi.fn(),
  pageUpdate: vi.fn(),
  regionFindMany: vi.fn(),
  regionUpdate: vi.fn(),
}));

vi.mock("@/shared/lib/db", () => ({
  db: {
    pageVersion: {
      findMany: dbMocks.pageFindMany,
      update: dbMocks.pageUpdate,
    },
    siteRegionVersion: {
      findMany: dbMocks.regionFindMany,
      update: dbMocks.regionUpdate,
    },
  },
}));

import { migrateStyleBaseDocuments } from "../migrate-style-base-documents";

function pageRow(id: string, version: number, slug: string, puckData: unknown) {
  return { id, version, root: { slug }, puckData };
}

function regionRow(
  id: string,
  version: number,
  key: "HEADER" | "FOOTER",
  puckData: unknown,
) {
  return { id, version, root: { key }, puckData };
}

const legacyPage = {
  root: {
    props: {
      size: { desktop: { maxWidth: "72rem" } },
      spacing: { desktop: { marginTop: "1rem" } },
    },
  },
  content: [
    {
      type: "Button",
      props: {
        id: "button-1",
        button: {
          link: {
            type: "external",
            url: "https://example.com/",
            label: "Read more",
          },
        },
        typography: { desktop: { fontSize: "1.25rem" } },
        decoration: { desktop: { backgroundColor: "#111111" } },
      },
    },
  ],
};

const migratedPage = {
  root: {
    props: {
      styles: {
        base: {
          size: { desktop: { maxWidth: "72rem" } },
          spacing: { desktop: { marginTop: "1rem" } },
        },
      },
    },
  },
  content: [
    {
      type: "Button",
      props: {
        id: "button-1",
        button: {
          link: {
            type: "external",
            url: "https://example.com/",
            label: "Read more",
          },
        },
        styles: {
          base: {
            typography: { desktop: { fontSize: "1.25rem" } },
            decoration: { desktop: { backgroundColor: "#111111" } },
          },
        },
      },
    },
  ],
};

const legacyRegion = {
  root: { props: {} },
  content: [
    {
      type: "LinkList",
      props: {
        id: "links-1",
        layout: { desktop: { display: "flex" } },
        typography: { desktop: { fontSize: "0.875rem" } },
      },
    },
  ],
};

const migratedRegion = {
  root: { props: {} },
  content: [
    {
      type: "LinkList",
      props: {
        id: "links-1",
        styles: {
          base: {
            layout: { desktop: { display: "flex" } },
            typography: { desktop: { fontSize: "0.875rem" } },
          },
        },
      },
    },
  ],
};

const malformedRegion = {
  root: { props: { layout: { desktop: { display: "flex" } } } },
  content: [
    {
      type: "Text",
      props: { id: "text-1", size: "2rem" },
    },
  ],
};

describe("migrateStyleBaseDocuments", () => {
  beforeEach(() => {
    dbMocks.pageFindMany.mockReset().mockResolvedValue([]);
    dbMocks.pageUpdate.mockReset().mockResolvedValue({});
    dbMocks.regionFindMany.mockReset().mockResolvedValue([]);
    dbMocks.regionUpdate.mockReset().mockResolvedValue({});
  });

  it("reports every stored version of both tables and writes nothing in dry-run mode", async () => {
    dbMocks.pageFindMany.mockResolvedValue([
      pageRow("page-v1", 1, "home", legacyPage),
      pageRow("page-v2", 2, "home", migratedPage),
      pageRow("page-v3", 3, "home", null),
    ]);
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "HEADER", legacyRegion),
      regionRow("region-v2", 2, "FOOTER", null),
    ]);

    const report = await migrateStyleBaseDocuments({ dryRun: true });

    expect(report).toMatchObject({
      scanned: 5,
      changed: 2,
      unchanged: 1,
      skipped: 2,
      failed: [],
      dryRun: true,
    });
    expect(report.documents).toEqual([
      {
        table: "page",
        versionId: "page-v1",
        label: "home",
        version: 1,
        changes: [
          {
            componentType: "root",
            componentId: undefined,
            moved: ["size", "spacing"],
            superseded: [],
          },
          {
            componentType: "Button",
            componentId: "button-1",
            moved: ["typography", "decoration"],
            superseded: [],
          },
        ],
        warnings: [],
      },
      {
        table: "siteRegion",
        versionId: "region-v1",
        label: "HEADER",
        version: 1,
        changes: [
          {
            componentType: "LinkList",
            componentId: "links-1",
            moved: ["layout", "typography"],
            superseded: [],
          },
        ],
        warnings: [],
      },
    ]);
    expect(dbMocks.pageUpdate).not.toHaveBeenCalled();
    expect(dbMocks.regionUpdate).not.toHaveBeenCalled();
  });

  it("writes the migrated document of both tables", async () => {
    dbMocks.pageFindMany.mockResolvedValue([
      pageRow("page-v1", 1, "home", legacyPage),
    ]);
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "HEADER", legacyRegion),
    ]);

    const report = await migrateStyleBaseDocuments();

    expect(report).toMatchObject({ scanned: 2, changed: 2, unchanged: 0 });
    expect(dbMocks.pageUpdate).toHaveBeenCalledTimes(1);
    expect(dbMocks.pageUpdate).toHaveBeenCalledWith({
      where: { id: "page-v1" },
      data: { puckData: migratedPage },
    });
    expect(dbMocks.regionUpdate).toHaveBeenCalledTimes(1);
    expect(dbMocks.regionUpdate).toHaveBeenCalledWith({
      where: { id: "region-v1" },
      data: { puckData: migratedRegion },
    });
  });

  it("keeps going when one row cannot be written", async () => {
    dbMocks.pageFindMany.mockResolvedValue([
      pageRow("page-v1", 1, "home", legacyPage),
    ]);
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "HEADER", legacyRegion),
    ]);
    dbMocks.pageUpdate.mockRejectedValueOnce(new Error("write failed"));

    const progress: string[] = [];
    const report = await migrateStyleBaseDocuments({
      onProgress: (line) => progress.push(line),
    });

    expect(report.scanned).toBe(2);
    expect(report.changed).toBe(1);
    expect(report.failed).toEqual([
      {
        table: "page",
        versionId: "page-v1",
        label: "home",
        version: 1,
        reason: "write failed",
      },
    ]);
    expect(report.documents.map((document) => document.versionId)).toEqual([
      "region-v1",
    ]);
    expect(progress).toContain("fail page home v1: write failed");
    expect(progress).toContain(
      "migrate siteRegion HEADER v1: LinkList#links-1: layout, typography -> styles.base",
    );
  });

  it("writes converted groups and reports warnings on the same document", async () => {
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "FOOTER", malformedRegion),
    ]);

    const progress: string[] = [];
    const report = await migrateStyleBaseDocuments({
      onProgress: (line) => progress.push(line),
    });

    expect(report.changed).toBe(1);
    expect(report.unchanged).toBe(0);
    expect(report.documents).toEqual([
      {
        table: "siteRegion",
        versionId: "region-v1",
        label: "FOOTER",
        version: 1,
        changes: [
          {
            componentType: "root",
            componentId: undefined,
            moved: ["layout"],
            superseded: [],
          },
        ],
        warnings: [
          {
            componentType: "Text",
            componentId: "text-1",
            reason: "size is not a responsive map; left unchanged",
          },
        ],
      },
    ]);
    expect(dbMocks.regionUpdate).toHaveBeenCalledTimes(1);
    expect(progress).toContain(
      "warn siteRegion FOOTER v1: Text#text-1 — size is not a responsive map; left unchanged",
    );
  });

  it("does not write a document that only has warnings", async () => {
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "FOOTER", {
        root: { props: {} },
        content: [{ type: "Text", props: { id: "text-1", size: "2rem" } }],
      }),
    ]);

    const report = await migrateStyleBaseDocuments();

    expect(report.changed).toBe(0);
    expect(report.unchanged).toBe(1);
    expect(report.documents).toEqual([
      {
        table: "siteRegion",
        versionId: "region-v1",
        label: "FOOTER",
        version: 1,
        changes: [],
        warnings: [
          {
            componentType: "Text",
            componentId: "text-1",
            reason: "size is not a responsive map; left unchanged",
          },
        ],
      },
    ]);
    expect(dbMocks.regionUpdate).not.toHaveBeenCalled();
  });

  it("reports the groups it would move in a dry run", async () => {
    dbMocks.pageFindMany.mockResolvedValue([
      pageRow("page-v1", 1, "home", legacyPage),
    ]);

    const progress: string[] = [];
    await migrateStyleBaseDocuments({
      dryRun: true,
      onProgress: (line) => progress.push(line),
    });

    expect(progress).toContain(
      "would migrate page home v1: root: size, spacing -> styles.base; Button#button-1: typography, decoration -> styles.base",
    );
  });

  it("reports no changes on a second run", async () => {
    dbMocks.pageFindMany.mockResolvedValue([
      pageRow("page-v1", 1, "home", migratedPage),
    ]);
    dbMocks.regionFindMany.mockResolvedValue([
      regionRow("region-v1", 1, "HEADER", migratedRegion),
    ]);

    const report = await migrateStyleBaseDocuments({ dryRun: true });

    expect(report).toMatchObject({
      scanned: 2,
      changed: 0,
      unchanged: 2,
      documents: [],
    });
  });
});
