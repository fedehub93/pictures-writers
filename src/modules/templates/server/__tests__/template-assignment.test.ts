import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ContentStatus,
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";

const created = {
  templateRoots: [] as string[],
  categories: [] as string[],
  productCategories: [] as string[],
  postRoots: [] as string[],
  productRoots: [] as string[],
};

async function createTemplateRoot(
  pageType: TemplatePageType = TemplatePageType.POST_DETAIL,
) {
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

async function createProductCategory() {
  const category = await db.productCategory.create({
    data: { title: `Shop ${randomUUID()}`, slug: `shop-${randomUUID()}` },
  });
  created.productCategories.push(category.id);
  return category;
}

async function createPostRoot() {
  const root = await db.postRoot.create({
    data: { slug: `post-${randomUUID()}` },
  });
  created.postRoots.push(root.id);
  return root;
}

async function createProductRoot() {
  const root = await db.productRoot.create({
    data: { slug: `product-${randomUUID()}`, type: "EBOOK" },
  });
  created.productRoots.push(root.id);
  return root;
}

beforeEach(() => {
  created.templateRoots.length = 0;
  created.categories.length = 0;
  created.productCategories.length = 0;
  created.postRoots.length = 0;
  created.productRoots.length = 0;
});

afterEach(async () => {
  // Every assignment cascade fires from these five parents, so deleting the
  // parents is also the cleanup for any rule the test created.
  if (created.templateRoots.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: created.templateRoots } },
    });
  }
  if (created.categories.length > 0) {
    await db.category.deleteMany({
      where: { id: { in: created.categories } },
    });
  }
  if (created.productCategories.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: created.productCategories } },
    });
  }
  if (created.postRoots.length > 0) {
    await db.postRoot.deleteMany({
      where: { id: { in: created.postRoots } },
    });
  }
  if (created.productRoots.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: created.productRoots } },
    });
  }
});

describe("TemplateAssignment partial unique indexes", () => {
  it("keeps one TYPE_DEFAULT rule per page type", async () => {
    const templateA = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const templateB = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const productTemplate = await createTemplateRoot(
      TemplatePageType.PRODUCT_DETAIL,
    );

    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_DETAIL,
        scope: TemplateAssignmentScope.TYPE_DEFAULT,
        templateRootId: templateA.id,
      },
    });

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.TYPE_DEFAULT,
          templateRootId: templateB.id,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    // A different page type may have its own default.
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.PRODUCT_DETAIL,
        scope: TemplateAssignmentScope.TYPE_DEFAULT,
        templateRootId: productTemplate.id,
      },
    });
  });

  it("keeps one rule per (page type, category)", async () => {
    const templateA = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const templateB = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const archiveTemplate = await createTemplateRoot(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
    );
    const category = await createCategory();

    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_DETAIL,
        scope: TemplateAssignmentScope.CATEGORY,
        templateRootId: templateA.id,
        postCategoryId: category.id,
      },
    });

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.CATEGORY,
          templateRootId: templateB.id,
          postCategoryId: category.id,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    // The same category at a different level (the archive's ENTITY rule) is a
    // different promise and coexists with the post detail's CATEGORY rule.
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: archiveTemplate.id,
        postCategoryId: category.id,
      },
    });
  });

  it("keeps one rule per (page type, entity) for detail pages", async () => {
    const templateA = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const templateB = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const productTemplateA = await createTemplateRoot(
      TemplatePageType.PRODUCT_DETAIL,
    );
    const productTemplateB = await createTemplateRoot(
      TemplatePageType.PRODUCT_DETAIL,
    );
    const postRoot = await createPostRoot();
    const productRoot = await createProductRoot();

    const cases: Array<{
      pageType: TemplatePageType;
      column: "postRootId" | "productRootId";
      rootId: string;
      templateId: string;
      otherTemplateId: string;
    }> = [
      {
        pageType: TemplatePageType.POST_DETAIL,
        column: "postRootId",
        rootId: postRoot.id,
        templateId: templateA.id,
        otherTemplateId: templateB.id,
      },
      {
        pageType: TemplatePageType.PRODUCT_DETAIL,
        column: "productRootId",
        rootId: productRoot.id,
        templateId: productTemplateA.id,
        otherTemplateId: productTemplateB.id,
      },
    ];

    for (const { pageType, column, rootId, templateId, otherTemplateId } of cases) {
      await db.templateAssignment.create({
        data: {
          pageType,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: templateId,
          [column]: rootId,
        },
      });

      await expect(
        db.templateAssignment.create({
          data: {
            pageType,
            scope: TemplateAssignmentScope.ENTITY,
            templateRootId: otherTemplateId,
            [column]: rootId,
          },
        }),
      ).rejects.toMatchObject({ code: "P2002" });
    }
  });

  it("keeps one rule per (page type, entity) for archives", async () => {
    const templateA = await createTemplateRoot(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
    );
    const templateB = await createTemplateRoot(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
    );
    const productTemplateA = await createTemplateRoot(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
    );
    const productTemplateB = await createTemplateRoot(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
    );
    const category = await createCategory();
    const productCategory = await createProductCategory();

    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: templateA.id,
        postCategoryId: category.id,
      },
    });
    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: templateB.id,
          postCategoryId: category.id,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: productTemplateA.id,
        productCategoryId: productCategory.id,
      },
    });
    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: productTemplateB.id,
          productCategoryId: productCategory.id,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});

describe("TemplateAssignment rule shape", () => {
  it("refuses a TYPE_DEFAULT rule that carries a target", async () => {
    const template = await createTemplateRoot();
    const category = await createCategory();

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.TYPE_DEFAULT,
          templateRootId: template.id,
          postCategoryId: category.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);
  });

  it("refuses a scoped rule that carries no target", async () => {
    const template = await createTemplateRoot();

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: template.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);
  });

  it("refuses a scoped rule that carries two targets", async () => {
    const template = await createTemplateRoot();
    const category = await createCategory();
    const postRoot = await createPostRoot();

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: template.id,
          postCategoryId: category.id,
          postRootId: postRoot.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);
  });

  it("refuses a rule whose scope writes the wrong target column", async () => {
    const template = await createTemplateRoot(TemplatePageType.POST_DETAIL);
    const category = await createCategory();
    const productCategory = await createProductCategory();

    // ENTITY for a post detail writes the post root column, never a category.
    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: template.id,
          postCategoryId: category.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);

    // A post page type has no product-category column at any scope.
    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.CATEGORY,
          templateRootId: template.id,
          productCategoryId: productCategory.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);
  });

  it("refuses a CATEGORY rule for an archive page type", async () => {
    // The archive's entity is the category itself, so CATEGORY — a level for
    // detail pages contained by a term — is not admitted for archives.
    const template = await createTemplateRoot(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
    );
    const category = await createCategory();

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
          scope: TemplateAssignmentScope.CATEGORY,
          templateRootId: template.id,
          postCategoryId: category.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_target_check/);
  });

  it("refuses a rule whose page type disagrees with its template's", async () => {
    const productTemplate = await createTemplateRoot(
      TemplatePageType.PRODUCT_DETAIL,
    );
    const postRoot = await createPostRoot();

    await expect(
      db.templateAssignment.create({
        data: {
          pageType: TemplatePageType.POST_DETAIL,
          scope: TemplateAssignmentScope.ENTITY,
          templateRootId: productTemplate.id,
          postRootId: postRoot.id,
        },
      }),
    ).rejects.toThrow(/TemplateAssignment_template_pageType_fkey/);
  });
});

describe("deleting a referenced row removes its assignment rules", () => {
  it("removes a template's rules when the template root is deleted", async () => {
    const template = await createTemplateRoot();
    const category = await createCategory();
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_DETAIL,
        scope: TemplateAssignmentScope.CATEGORY,
        templateRootId: template.id,
        postCategoryId: category.id,
      },
    });

    await db.templateRoot.delete({ where: { id: template.id } });

    const rules = await db.templateAssignment.findMany({
      where: { templateRootId: template.id },
    });
    expect(rules).toHaveLength(0);
  });

  it("removes a rule's category with the category", async () => {
    const template = await createTemplateRoot(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
    );
    const category = await createCategory();
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: template.id,
        postCategoryId: category.id,
      },
    });

    await db.category.delete({ where: { id: category.id } });

    const rules = await db.templateAssignment.findMany({
      where: { postCategoryId: category.id },
    });
    expect(rules).toHaveLength(0);
  });

  it("removes a rule's product category with the product category", async () => {
    const template = await createTemplateRoot(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
    );
    const productCategory = await createProductCategory();
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: template.id,
        productCategoryId: productCategory.id,
      },
    });

    await db.productCategory.delete({ where: { id: productCategory.id } });

    const rules = await db.templateAssignment.findMany({
      where: { productCategoryId: productCategory.id },
    });
    expect(rules).toHaveLength(0);
  });

  it("removes a rule's post with the post root", async () => {
    const template = await createTemplateRoot();
    const postRoot = await createPostRoot();
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.POST_DETAIL,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: template.id,
        postRootId: postRoot.id,
      },
    });

    await db.postRoot.delete({ where: { id: postRoot.id } });

    const rules = await db.templateAssignment.findMany({
      where: { postRootId: postRoot.id },
    });
    expect(rules).toHaveLength(0);
  });

  it("removes a rule's product with the product root", async () => {
    const template = await createTemplateRoot(TemplatePageType.PRODUCT_DETAIL);
    const productRoot = await createProductRoot();
    await db.templateAssignment.create({
      data: {
        pageType: TemplatePageType.PRODUCT_DETAIL,
        scope: TemplateAssignmentScope.ENTITY,
        templateRootId: template.id,
        productRootId: productRoot.id,
      },
    });

    await db.productRoot.delete({ where: { id: productRoot.id } });

    const rules = await db.templateAssignment.findMany({
      where: { productRootId: productRoot.id },
    });
    expect(rules).toHaveLength(0);
  });
});

describe("TemplateRoot and TemplateVersion storage", () => {
  it("numbers versions uniquely per root", async () => {
    const root = await createTemplateRoot();

    await db.templateVersion.create({
      data: { rootId: root.id, version: 1 },
    });

    await expect(
      db.templateVersion.create({
        data: { rootId: root.id, version: 1 },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    await db.templateVersion.create({
      data: { rootId: root.id, version: 2 },
    });
  });

  it("deletes a root's versions with it", async () => {
    const root = await createTemplateRoot();
    await db.templateVersion.create({
      data: { rootId: root.id, version: 1 },
    });
    await db.templateVersion.create({
      data: {
        rootId: root.id,
        version: 2,
        status: ContentStatus.PUBLISHED,
      },
    });

    await db.templateRoot.delete({ where: { id: root.id } });

    const versions = await db.templateVersion.findMany({
      where: { rootId: root.id },
    });
    expect(versions).toHaveLength(0);
  });

  it("clears the root's version pointers when their version is deleted", async () => {
    const root = await createTemplateRoot();
    const draft = await db.templateVersion.create({
      data: { rootId: root.id, version: 1 },
    });
    const live = await db.templateVersion.create({
      data: { rootId: root.id, version: 2 },
    });
    await db.templateRoot.update({
      where: { id: root.id },
      data: { currentVersionId: draft.id, liveVersionId: live.id },
    });

    await db.templateVersion.delete({ where: { id: draft.id } });

    const afterDraft = await db.templateRoot.findUniqueOrThrow({
      where: { id: root.id },
    });
    expect(afterDraft.currentVersionId).toBeNull();
    expect(afterDraft.liveVersionId).toBe(live.id);

    await db.templateVersion.delete({ where: { id: live.id } });

    const afterLive = await db.templateRoot.findUniqueOrThrow({
      where: { id: root.id },
    });
    expect(afterLive.liveVersionId).toBeNull();
  });
});
