import { randomUUID } from "node:crypto";

import type { ReactElement } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/lib/auth-utils", () => ({
  requirePermission: vi.fn(async () => undefined),
}));

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/modules/templates/ui/views/template-editor-view", () => ({
  TemplateEditorView: () => null,
}));

import { ContentStatus, TemplatePageType } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import TemplateEditorPage from "@/app/(admin)/admin/(routes)/page-templates/[rootId]/page";

const postRootIds: string[] = [];
const templateRootIds: string[] = [];

function unique(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

async function createPost({
  title,
  firstPublishedAt,
}: {
  title: string;
  firstPublishedAt: Date;
}) {
  const root = await db.postRoot.create({
    data: { slug: unique("post"), firstPublishedAt },
  });
  postRootIds.push(root.id);
  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title,
      status: ContentStatus.PUBLISHED,
      publishedAt: firstPublishedAt,
    },
  });
  await db.postRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });
  return { id: root.id, title };
}

async function createTemplate() {
  const root = await db.templateRoot.create({
    data: {
      pageType: TemplatePageType.POST_DETAIL,
      name: `Template ${unique("name")}`,
    },
  });
  templateRootIds.push(root.id);
  const puckData = {
    root: {},
    content: [{ type: "Text", props: { id: "title", text: "<p>{{ post.title }}</p>" } }],
  };
  const version = await db.templateVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: ContentStatus.DRAFT,
      puckData: puckData as unknown as PrismaJson.PuckData,
    },
  });
  await db.templateRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id },
  });
  return { rootId: root.id, versionId: version.id, puckData };
}

beforeEach(() => {
  postRootIds.length = 0;
  templateRootIds.length = 0;
});

afterEach(async () => {
  if (templateRootIds.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: templateRootIds } },
    });
  }
  if (postRootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: postRootIds } } });
  }
});

describe("template editor page sample URL state", () => {
  it("reads the sample pick from the URL, builds the canvas sources metadata and never persists the pick", async () => {
    const older = await createPost({
      title: "Older sample",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newer = await createPost({
      title: "Newer sample",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
    });
    const template = await createTemplate();

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({ sample: older.id }),
    })) as ReactElement<Record<string, unknown>>;

    const props = element.props as {
      metadata: {
        template: {
          sample: { id: string; title: string };
          sources: Record<string, { value: unknown }>;
        };
        dynamicValues: {
          sources: Array<{
            key: string;
            label: string;
            group: string;
            category: string;
            preview: string;
          }>;
        };
      };
      sampleOptions: { id: string; title: string }[];
      selectedSampleId: string;
    };

    expect(props.metadata.template.sample).toEqual(older);
    expect(props.metadata.template.sources["post.title"]?.value).toBe(
      "Older sample",
    );
    expect(
      props.metadata.dynamicValues.sources.find(
        (source) => source.key === "post.title",
      ),
    ).toEqual({
      key: "post.title",
      label: "Title",
      group: "Post",
      category: "text",
      preview: "Older sample",
    });
    expect(
      props.metadata.dynamicValues.sources.some(
        (source) => source.key === "settings.siteName",
      ),
    ).toBe(true);
    expect(props.selectedSampleId).toBe(older.id);
    expect(props.sampleOptions).toEqual(
      expect.arrayContaining([older, newer]),
    );

    const stored = await db.templateVersion.findUniqueOrThrow({
      where: { id: template.versionId },
      select: { puckData: true },
    });
    expect(stored.puckData).toEqual(template.puckData);
    expect(JSON.stringify(stored.puckData)).not.toContain(older.id);
  });

  it("uses the default (most recently published) sample when the URL carries none", async () => {
    const older = await createPost({
      title: "Older default check",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newer = await createPost({
      title: "Newer default check",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
    });
    const template = await createTemplate();

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;

    const props = element.props as {
      metadata: {
        template: { sample: { id: string }; sources: Record<string, { value: unknown }> };
      };
      selectedSampleId: string;
    };

    expect(props.metadata.template.sample.id).toBe(newer.id);
    expect(props.metadata.template.sources["post.title"]?.value).toBe(
      "Newer default check",
    );
    expect(props.selectedSampleId).not.toBe(older.id);
  });
});
