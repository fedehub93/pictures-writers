import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";

import { listPageTemplateSections } from "../queries/list-page-templates";

const created = {
  templateRoots: [] as string[],
  categories: [] as string[],
  productCategories: [] as string[],
};

async function createTemplate(pageType: "POST_DETAIL" | "POST_CATEGORY_ARCHIVE") {
  const root = await db.templateRoot.create({
    data: { pageType, name: `Template ${randomUUID()}` },
  });
  created.templateRoots.push(root.id);
  return root;
}

async function createCategory() {
  const category = await db.category.create({
    data: { title: `Category ${randomUUID()}`, slug: `cat-${randomUUID()}` },
  });
  created.categories.push(category.id);
  return category;
}

beforeEach(() => {
  created.templateRoots.length = 0;
  created.categories.length = 0;
  created.productCategories.length = 0;
});

afterEach(async () => {
  if (created.templateRoots.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: created.templateRoots } },
    });
  }
  if (created.categories.length > 0) {
    await db.category.deleteMany({ where: { id: { in: created.categories } } });
  }
  if (created.productCategories.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: created.productCategories } },
    });
  }
});

describe("listPageTemplateSections", () => {
  it("groups templates, the default and the category overrides per page type", async () => {
    const defaultTemplate = await createTemplate("POST_DETAIL");
    const overrideTemplate = await createTemplate("POST_DETAIL");
    const archiveTemplate = await createTemplate("POST_CATEGORY_ARCHIVE");
    const overriddenCategory = await createCategory();
    const plainCategory = await createCategory();

    await db.templateAssignment.create({
      data: {
        pageType: "POST_DETAIL",
        scope: "TYPE_DEFAULT",
        templateRootId: defaultTemplate.id,
      },
    });
    // A CATEGORY rule for the detail, an ENTITY rule for the archive: both
    // target the same post category but different page types.
    await db.templateAssignment.create({
      data: {
        pageType: "POST_DETAIL",
        scope: "CATEGORY",
        templateRootId: overrideTemplate.id,
        postCategoryId: overriddenCategory.id,
      },
    });
    await db.templateAssignment.create({
      data: {
        pageType: "POST_CATEGORY_ARCHIVE",
        scope: "ENTITY",
        templateRootId: archiveTemplate.id,
        postCategoryId: overriddenCategory.id,
      },
    });

    const sections = await listPageTemplateSections();

    // One section per registered page type, in registry order.
    expect(sections.map((section) => section.pageType)).toEqual([
      "POST_DETAIL",
      "PRODUCT_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ]);

    const postDetail = sections[0];
    expect(postDetail?.title).toBe("Post detail");
    expect(postDetail?.templates.map(({ rootId }) => rootId)).toEqual(
      expect.arrayContaining([
        defaultTemplate.id,
        overrideTemplate.id,
      ]),
    );
    expect(
      postDetail?.templates.find(
        (template) => template.rootId === defaultTemplate.id,
      )?.hasLiveVersion,
    ).toBe(false);

    const override = postDetail?.categories.find(
      (category) => category.id === overriddenCategory.id,
    );
    expect(override?.templateRootId).toBe(overrideTemplate.id);

    const plain = postDetail?.categories.find(
      (category) => category.id === plainCategory.id,
    );
    expect(plain?.templateRootId).toBeNull();

    // The archive section sees the same category with its own rule, and no
    // leak of the detail section's rule into it.
    const archive = sections[2];
    expect(
      archive?.categories.find(
        (category) => category.id === overriddenCategory.id,
      )?.templateRootId,
    ).toBe(archiveTemplate.id);
    expect(archive?.defaultTemplateRootId).toBeNull();

    // The shop sections carry the product taxonomy, not the posts'.
    const productDetail = sections[1];
    expect(productDetail?.categories).toEqual(
      sections[3]?.categories ?? [],
    );
    expect(productDetail?.templates).toHaveLength(0);
  });

  it("reports the live version state of each template", async () => {
    const template = await createTemplate("POST_DETAIL");

    const version = await db.templateVersion.create({
      data: {
        rootId: template.id,
        version: 1,
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
    await db.templateRoot.update({
      where: { id: template.id },
      data: {
        currentVersionId: version.id,
        liveVersionId: version.id,
      },
    });

    const sections = await listPageTemplateSections();
    const summary = sections[0]?.templates.find(
      (candidate) => candidate.rootId === template.id,
    );

    expect(summary?.hasLiveVersion).toBe(true);
    expect(summary?.liveVersionNumber).toBe(1);
    expect(summary?.currentVersionNumber).toBe(1);
    expect(summary?.currentStatus).toBe("PUBLISHED");
    expect(summary?.publishedAt).not.toBeNull();
  });
});
