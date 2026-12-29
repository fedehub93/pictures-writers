import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Prisma } from "@/generated/prisma";
import {
  ContentStatus,
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";import { db } from "@/shared/lib/db";

import { resolveTemplate } from "../resolve-template";

/** A recognizable document so each assertion names the template that won. */
function markerDocument(marker: string): PrismaJson.PuckData {
  return {
    root: { props: {} },
    content: [],
    marker,
  } as unknown as PrismaJson.PuckData;
}

const created = {
  templateRoots: [] as string[],
  categories: [] as string[],
  productCategories: [] as string[],
  postRoots: [] as string[],
  productRoots: [] as string[],
};

async function createTemplate(options: {
  pageType: TemplatePageType;
  live?: boolean;
  marker?: string;
}) {
  const { pageType, live = true, marker = randomUUID() } = options;
  const root = await db.templateRoot.create({
    data: { pageType, name: `Template ${randomUUID()}` },
  });
  created.templateRoots.push(root.id);

  const version = await db.templateVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: live ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
      puckData: markerDocument(marker),
      publishedAt: live ? new Date() : null,
    },
  });

  await db.templateRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(live ? { liveVersionId: version.id } : {}),
    },
  });

  return root;
}

async function createCategory(slug?: string) {
  const category = await db.category.create({
    data: {
      title: `Category ${randomUUID()}`,
      slug: slug ?? `cat-${randomUUID()}`,
    },
  });
  created.categories.push(category.id);
  return category;
}

async function createProductCategory(slug?: string) {
  const category = await db.productCategory.create({
    data: {
      title: `Shop ${randomUUID()}`,
      slug: slug ?? `shop-${randomUUID()}`,
    },
  });
  created.productCategories.push(category.id);
  return category;
}

async function createPublishedPost(
  categories: ReadonlyArray<{ id: string; sort: number }>,
) {
  const root = await db.postRoot.create({
    data: { slug: `post-${randomUUID()}` },
  });
  created.postRoots.push(root.id);

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      title: `Post ${randomUUID()}`,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
    },
  });

  for (const { id, sort } of categories) {
    await db.postCategory.create({
      data: { postId: version.id, categoryId: id, sort },
    });
  }

  await db.postRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });

  return root;
}

async function createPublishedProduct(categoryId?: string) {
  const root = await db.productRoot.create({
    data: { slug: `product-${randomUUID()}`, type: "EBOOK" },
  });
  created.productRoots.push(root.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title: `Product ${randomUUID()}`,
      version: 1,
      status: ContentStatus.PUBLISHED,
      categoryId: categoryId ?? null,
      publishedAt: new Date(),
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });

  return root;
}

async function addRule(data: Prisma.TemplateAssignmentCreateInput) {
  return db.templateAssignment.create({ data });
}

beforeEach(() => {
  created.templateRoots.length = 0;
  created.categories.length = 0;
  created.productCategories.length = 0;
  created.postRoots.length = 0;
  created.productRoots.length = 0;
});

afterEach(async () => {
  // Rules cascade from these parents, so deleting the parents cleans up the
  // rules a test created as well.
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
  if (created.postRoots.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: created.postRoots } } });
  }
  if (created.productRoots.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: created.productRoots } },
    });
  }
});

describe("resolveTemplate specificity chain", () => {
  it("prefers the entity rule over the category and default rules", async () => {
    const category = await createCategory();
    const post = await createPublishedPost([{ id: category.id, sort: 0 }]);
    const entityTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "entity",
    });
    const categoryTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "category",
    });
    const defaultTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "default",
    });

    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.ENTITY,
      template: { connect: { id: entityTemplate.id } },
      postRoot: { connect: { id: post.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: categoryTemplate.id } },
      postCategory: { connect: { id: category.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: defaultTemplate.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved?.templateRootId).toBe(entityTemplate.id);
    expect(resolved?.puckData).toMatchObject({ marker: "entity" });
  });

  it("falls back to the category rule and then the default rule", async () => {
    const category = await createCategory();
    const post = await createPublishedPost([{ id: category.id, sort: 0 }]);
    const categoryTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "category",
    });
    const defaultTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "default",
    });

    const categoryRule = await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: categoryTemplate.id } },
      postCategory: { connect: { id: category.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: defaultTemplate.id } },
    });

    const viaCategory = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(viaCategory?.templateRootId).toBe(categoryTemplate.id);

    await db.templateAssignment.delete({ where: { id: categoryRule.id } });

    const viaDefault = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(viaDefault?.templateRootId).toBe(defaultTemplate.id);
  });

  it("returns null when no rule matches, keeping the hard-coded view", async () => {
    const category = await createCategory();
    const post = await createPublishedPost([{ id: category.id, sort: 0 }]);
    // A rule for another page type must not leak into the resolution.
    const otherTypeTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      marker: "other",
    });
    await addRule({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: otherTypeTemplate.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved).toBeNull();
  });

  it("skips a template with no live version and falls through the chain", async () => {
    const category = await createCategory();
    const post = await createPublishedPost([{ id: category.id, sort: 0 }]);
    const draftEntityTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      live: false,
      marker: "draft-entity",
    });
    const liveCategoryTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "live-category",
    });

    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.ENTITY,
      template: { connect: { id: draftEntityTemplate.id } },
      postRoot: { connect: { id: post.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: liveCategoryTemplate.id } },
      postCategory: { connect: { id: category.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved?.templateRootId).toBe(liveCategoryTemplate.id);
    expect(resolved?.puckData).toMatchObject({ marker: "live-category" });
  });

  it("returns null when the only matching rule points at a template with no live version", async () => {
    const category = await createCategory();
    const post = await createPublishedPost([{ id: category.id, sort: 0 }]);
    const draftDefaultTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      live: false,
      marker: "draft-default",
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: draftDefaultTemplate.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved).toBeNull();
  });

  it("stops serving a template once its live version is unpublished", async () => {
    const post = await createPublishedPost([]);
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "live",
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: template.id } },
    });

    const before = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(before?.templateRootId).toBe(template.id);

    await db.templateRoot.update({
      where: { id: template.id },
      data: { liveVersionId: null },
    });

    const after = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(after).toBeNull();
  });
});

describe("resolveTemplate multi-category tie-break", () => {
  it("breaks ties by the post's editorial category order", async () => {
    const firstCategory = await createCategory();
    const secondCategory = await createCategory();
    // The post lists secondCategory first: its editorial sort is lower.
    const post = await createPublishedPost([
      { id: secondCategory.id, sort: 0 },
      { id: firstCategory.id, sort: 1 },
    ]);
    const firstTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "first",
    });
    const secondTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "second",
    });

    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: firstTemplate.id } },
      postCategory: { connect: { id: firstCategory.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: secondTemplate.id } },
      postCategory: { connect: { id: secondCategory.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved?.templateRootId).toBe(secondTemplate.id);
  });

  it("breaks equal editorial order by the category slug", async () => {
    const alpha = await createCategory(`alpha-${randomUUID()}`);
    const beta = await createCategory(`beta-${randomUUID()}`);
    const post = await createPublishedPost([
      { id: beta.id, sort: 5 },
      { id: alpha.id, sort: 5 },
    ]);
    const alphaTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "alpha",
    });
    const betaTemplate = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "beta",
    });

    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: betaTemplate.id } },
      postCategory: { connect: { id: beta.id } },
    });
    await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: alphaTemplate.id } },
      postCategory: { connect: { id: alpha.id } },
    });

    const resolved = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });

    expect(resolved?.templateRootId).toBe(alphaTemplate.id);
  });
});

describe("resolveTemplate per page type", () => {
  it("resolves product detail rules through the product's category", async () => {
    const productCategory = await createProductCategory();
    const product = await createPublishedProduct(productCategory.id);
    const categoryTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      marker: "product-category",
    });
    const entityTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      marker: "product-entity",
    });

    await addRule({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      scope: TemplateAssignmentScope.CATEGORY,
      template: { connect: { id: categoryTemplate.id } },
      productCategory: { connect: { id: productCategory.id } },
    });
    await addRule({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      scope: TemplateAssignmentScope.ENTITY,
      template: { connect: { id: entityTemplate.id } },
      productRoot: { connect: { id: product.id } },
    });

    const resolved = await resolveTemplate("PRODUCT_DETAIL", {
      productRootId: product.id,
    });

    expect(resolved?.templateRootId).toBe(entityTemplate.id);
  });

  it("resolves a post category archive on the category itself", async () => {
    const category = await createCategory();
    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      marker: "archive",
    });
    await addRule({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      scope: TemplateAssignmentScope.ENTITY,
      template: { connect: { id: template.id } },
      postCategory: { connect: { id: category.id } },
    });

    const resolved = await resolveTemplate("POST_CATEGORY_ARCHIVE", {
      postCategoryId: category.id,
    });

    expect(resolved?.templateRootId).toBe(template.id);
    expect(resolved?.puckData).toMatchObject({ marker: "archive" });
  });

  it("resolves a product category archive on the category itself", async () => {
    const productCategory = await createProductCategory();
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      marker: "shop-archive",
    });
    await addRule({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      scope: TemplateAssignmentScope.ENTITY,
      template: { connect: { id: template.id } },
      productCategory: { connect: { id: productCategory.id } },
    });

    const resolved = await resolveTemplate("PRODUCT_CATEGORY_ARCHIVE", {
      productCategoryId: productCategory.id,
    });

    expect(resolved?.templateRootId).toBe(template.id);
  });

  it("returns null for an archive with no matching rule", async () => {
    const category = await createCategory();

    const resolved = await resolveTemplate("POST_CATEGORY_ARCHIVE", {
      postCategoryId: category.id,
    });

    expect(resolved).toBeNull();
  });
});

describe("resolveTemplate across republishes", () => {
  it("keeps the assignment and reads the live version after a republish", async () => {
    const post = await createPublishedPost([]);
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      marker: "v1",
    });
    const rule = await addRule({
      pageType: TemplatePageType.POST_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      template: { connect: { id: template.id } },
    });

    const before = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(before?.puckData).toMatchObject({ marker: "v1" });

    // Republish: a second version goes live while the rule keeps pointing at
    // the root, never at a version.
    const v2 = await db.templateVersion.create({
      data: {
        rootId: template.id,
        version: 2,
        status: ContentStatus.PUBLISHED,
        puckData: markerDocument("v2"),
        publishedAt: new Date(),
      },
    });
    await db.templateVersion.update({
      where: { rootId_version: { rootId: template.id, version: 1 } },
      data: { status: ContentStatus.CHANGED },
    });
    await db.templateRoot.update({
      where: { id: template.id },
      data: { liveVersionId: v2.id, currentVersionId: v2.id },
    });

    const after = await resolveTemplate("POST_DETAIL", {
      postRootId: post.id,
    });
    expect(after?.puckData).toMatchObject({ marker: "v2" });
    expect(after?.version).toBe(2);

    // The rule itself was untouched: assignments reference roots.
    const survivingRule = await db.templateAssignment.findUnique({
      where: { id: rule.id },
    });
    expect(survivingRule?.templateRootId).toBe(template.id);
  });
});
