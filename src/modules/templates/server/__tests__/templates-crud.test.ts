import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The procedures only need the router builders, not the auth middleware. This
// mock swaps the permission procedure for a plain one so the round-trip can be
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

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (callback: unknown) => callback,
}));

import { createCallerFactory } from "@/trpc/init";
import { revalidatePath } from "next/cache";

import type { Data } from "@puckeditor/core";
import { ContentStatus, TemplateAssignmentScope } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { TEMPLATE_PAGE_TYPE_REGISTRY } from "../../registry";
import { pageTemplatesRouter } from "../procedures";

const createCaller = createCallerFactory(pageTemplatesRouter);

const POST_DETAIL_PATTERNS = TEMPLATE_PAGE_TYPE_REGISTRY.POST_DETAIL.routePatterns;
const POST_CATEGORY_ARCHIVE_PATTERNS =
  TEMPLATE_PAGE_TYPE_REGISTRY.POST_CATEGORY_ARCHIVE.routePatterns;

const userIds: string[] = [];
const templateRootIds: string[] = [];
const categoryIds: string[] = [];
const productCategoryIds: string[] = [];

let caller: ReturnType<typeof createCaller>;
let currentUserId: string;

beforeEach(async () => {
  userIds.length = 0;
  templateRootIds.length = 0;
  categoryIds.length = 0;
  productCategoryIds.length = 0;
  vi.clearAllMocks();

  const user = await db.user.create({
    data: { email: `user-${randomUUID()}@example.com` },
  });
  userIds.push(user.id);
  currentUserId = user.id;
  caller = createCaller({ userId: user.id, auth: { id: user.id } });
});

afterEach(async () => {
  // Deleting the parents cascades the versions and every assignment rule a
  // test created.
  if (templateRootIds.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: templateRootIds } },
    });
  }
  if (categoryIds.length > 0) {
    await db.category.deleteMany({ where: { id: { in: categoryIds } } });
  }
  if (productCategoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: productCategoryIds } },
    });
  }
  if (userIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  }
});

async function createTemplate(
  pageType: keyof typeof TEMPLATE_PAGE_TYPE_REGISTRY = "POST_DETAIL",
  name = `Template ${randomUUID()}`,
) {
  const created = await caller.create({ pageType, name });
  templateRootIds.push(created.rootId);
  return created;
}

async function createCategory() {
  const category = await db.category.create({
    data: { title: `Category ${randomUUID()}`, slug: `cat-${randomUUID()}` },
  });
  categoryIds.push(category.id);
  return category;
}

async function createProductCategory() {
  const category = await db.productCategory.create({
    data: { title: `Shop ${randomUUID()}`, slug: `shop-${randomUUID()}` },
  });
  productCategoryIds.push(category.id);
  return category;
}

function documentWithText(text: string): Data {
  return {
    root: {},
    content: [
      { type: "Text", props: { id: `text-${randomUUID()}`, text } },
    ],
  } as unknown as Data;
}

describe("pageTemplatesRouter create", () => {
  it("creates a root with an initial DRAFT version", async () => {
    const created = await createTemplate("POST_DETAIL", "Blog default");

    expect(created.name).toBe("Blog default");
    expect(created.pageType).toBe("POST_DETAIL");
    expect(created.version).toBe(1);
    expect(created.status).toBe(ContentStatus.DRAFT);
    expect(created.userId).toBe(currentUserId);

    const root = await db.templateRoot.findUniqueOrThrow({
      where: { id: created.rootId },
    });
    expect(root.currentVersionId).toBe(created.id);
    expect(root.liveVersionId).toBeNull();

    const versions = await db.templateVersion.findMany({
      where: { rootId: created.rootId },
    });
    expect(versions).toHaveLength(1);
  });
});

describe("pageTemplatesRouter update", () => {
  it("saves the document on the current draft in place", async () => {
    const created = await createTemplate();
    const document = documentWithText("Edited");

    const saved = await caller.update({
      id: created.id,
      rootId: created.rootId,
      puckData: document,
    });

    expect(saved.version).toBe(1);
    expect(saved.puckData).toEqual(document);

    const versions = await db.templateVersion.findMany({
      where: { rootId: created.rootId },
    });
    expect(versions).toHaveLength(1);
    expect(versions[0]?.puckData).toEqual(document);
  });

  it("keeps the previous document when the edit carries no puckData", async () => {
    const created = await createTemplate();
    const document = documentWithText("First");
    await caller.update({
      id: created.id,
      rootId: created.rootId,
      puckData: document,
    });

    const saved = await caller.update({
      id: created.id,
      rootId: created.rootId,
      puckData: null,
    });

    expect(saved.puckData).toEqual(document);
  });

  it("rejects a version that is no longer the current one", async () => {
    const created = await createTemplate();

    const v2 = await db.templateVersion.create({
      data: { rootId: created.rootId, version: 2, status: ContentStatus.DRAFT },
    });
    await db.templateRoot.update({
      where: { id: created.rootId },
      data: { currentVersionId: v2.id },
    });

    await expect(
      caller.update({
        id: created.id,
        rootId: created.rootId,
        puckData: documentWithText("Stale"),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects an unknown root or version", async () => {
    const created = await createTemplate();

    await expect(
      caller.update({
        id: created.id,
        rootId: randomUUID(),
        puckData: null,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      caller.update({
        id: randomUUID(),
        rootId: created.rootId,
        puckData: null,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects a document with a duplicated CSS ID", async () => {
    const created = await createTemplate();
    const document = {
      root: {},
      content: [
        {
          type: "Text",
          props: {
            id: "a",
            styles: { base: { layout: { cssId: "faq" } } },
          },
        },
        {
          type: "Text",
          props: {
            id: "b",
            styles: { base: { layout: { cssId: "#FAQ" } } },
          },
        },
      ],
    } as unknown as Data;

    await expect(
      caller.update({
        id: created.id,
        rootId: created.rootId,
        puckData: document,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("forks a CHANGED revision when the current one is live", async () => {
    const created = await createTemplate();
    await caller.publish({ id: created.id, rootId: created.rootId });
    vi.mocked(revalidatePath).mockClear();

    const forked = await caller.update({
      id: created.id,
      rootId: created.rootId,
      puckData: documentWithText("While live"),
    });

    expect(forked.version).toBe(2);
    expect(forked.status).toBe(ContentStatus.CHANGED);

    const root = await db.templateRoot.findUniqueOrThrow({
      where: { id: created.rootId },
    });
    expect(root.currentVersionId).toBe(forked.id);
    // The live version keeps serving the published document, so saving a
    // change while live never touches the public render.
    expect(root.liveVersionId).toBe(created.id);
    // A draft is private: the save revalidates nothing.
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("pageTemplatesRouter publish", () => {
  it("promotes the version to live and revalidates the page type's routes", async () => {
    const created = await createTemplate();

    const published = await caller.publish({
      id: created.id,
      rootId: created.rootId,
    });

    expect(published.status).toBe(ContentStatus.PUBLISHED);
    expect(published.publishedAt).not.toBeNull();

    const root = await db.templateRoot.findUniqueOrThrow({
      where: { id: created.rootId },
    });
    expect(root.liveVersionId).toBe(created.id);
    expect(root.firstPublishedAt).not.toBeNull();

    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("demotes the previous live version on a republish", async () => {
    const created = await createTemplate();
    await caller.publish({ id: created.id, rootId: created.rootId });

    const forked = await caller.update({
      id: created.id,
      rootId: created.rootId,
      puckData: documentWithText("Second edition"),
    });
    const republished = await caller.publish({
      id: forked.id,
      rootId: created.rootId,
    });

    expect(republished.version).toBe(2);
    expect(republished.status).toBe(ContentStatus.PUBLISHED);

    const versions = await db.templateVersion.findMany({
      where: { rootId: created.rootId },
      orderBy: { version: "asc" },
    });
    expect(versions.map(({ status }) => status)).toEqual([
      ContentStatus.CHANGED,
      ContentStatus.PUBLISHED,
    ]);
  });

  it("is a no-op when the version is already live", async () => {
    const created = await createTemplate();
    const first = await caller.publish({
      id: created.id,
      rootId: created.rootId,
    });

    const second = await caller.publish({
      id: created.id,
      rootId: created.rootId,
    });

    expect(second.id).toBe(first.id);
    expect(second.status).toBe(ContentStatus.PUBLISHED);
  });

  it("rejects an unknown root or version", async () => {
    const created = await createTemplate();

    await expect(
      caller.publish({ id: created.id, rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      caller.publish({ id: randomUUID(), rootId: created.rootId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("pageTemplatesRouter unpublish", () => {
  it("clears the live pointer, keeps the draft and revalidates", async () => {
    const created = await createTemplate();
    await caller.publish({ id: created.id, rootId: created.rootId });
    vi.mocked(revalidatePath).mockClear();

    const unpublished = await caller.unpublish({ rootId: created.rootId });

    expect(unpublished.liveVersionId).toBeNull();

    const root = await db.templateRoot.findUniqueOrThrow({
      where: { id: created.rootId },
    });
    expect(root.liveVersionId).toBeNull();
    // The revision stays current so the editor keeps their draft.
    expect(root.currentVersionId).toBe(created.id);

    const version = await db.templateVersion.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(version.status).toBe(ContentStatus.CHANGED);

    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("is a no-op that still revalidates for a template that is not live", async () => {
    const created = await createTemplate();

    const unpublished = await caller.unpublish({
      rootId: created.rootId,
    });

    expect(unpublished.liveVersionId).toBeNull();

    const root = await db.templateRoot.findUniqueOrThrow({
      where: { id: created.rootId },
    });
    expect(root.liveVersionId).toBeNull();

    // Revalidation is unconditional, as for the Site regions: an idempotent
    // revalidate is harmless while a missed one would serve a stale page.
    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("rejects an unknown root", async () => {
    await expect(caller.unpublish({ rootId: randomUUID() })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
  });
});

describe("pageTemplatesRouter delete", () => {
  it("deletes the root, its versions and its rules, and revalidates", async () => {
    const created = await createTemplate();
    await caller.publish({ id: created.id, rootId: created.rootId });
    await caller.assignDefault({
      pageType: "POST_DETAIL",
      templateRootId: created.rootId,
    });
    vi.mocked(revalidatePath).mockClear();

    const deleted = await caller.delete({ rootId: created.rootId });

    expect(deleted.pageType).toBe("POST_DETAIL");

    expect(
      await db.templateRoot.findUnique({ where: { id: created.rootId } }),
    ).toBeNull();
    expect(
      await db.templateVersion.findFirst({
        where: { rootId: created.rootId },
      }),
    ).toBeNull();
    expect(
      await db.templateAssignment.findFirst({
        where: { templateRootId: created.rootId },
      }),
    ).toBeNull();

    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("rejects an unknown root", async () => {
    await expect(caller.delete({ rootId: randomUUID() })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("pageTemplatesRouter assignDefault", () => {
  it("sets, replaces and clears the type default, revalidating each time", async () => {
    const first = await createTemplate();
    const second = await createTemplate();

    const assigned = await caller.assignDefault({
      pageType: "POST_DETAIL",
      templateRootId: first.rootId,
    });
    expect(assigned.templateRootId).toBe(first.rootId);

    let rules = await db.templateAssignment.findMany({
      where: { pageType: "POST_DETAIL", scope: TemplateAssignmentScope.TYPE_DEFAULT },
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]?.templateRootId).toBe(first.rootId);
    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }

    vi.mocked(revalidatePath).mockClear();
    const reassigned = await caller.assignDefault({
      pageType: "POST_DETAIL",
      templateRootId: second.rootId,
    });
    expect(reassigned.templateRootId).toBe(second.rootId);

    rules = await db.templateAssignment.findMany({
      where: { pageType: "POST_DETAIL", scope: TemplateAssignmentScope.TYPE_DEFAULT },
    });
    // One default per page type: the replace never leaves two rows.
    expect(rules).toHaveLength(1);
    expect(rules[0]?.templateRootId).toBe(second.rootId);
    expect(revalidatePath).toHaveBeenCalled();

    vi.mocked(revalidatePath).mockClear();
    const cleared = await caller.assignDefault({
      pageType: "POST_DETAIL",
      templateRootId: null,
    });
    expect(cleared.templateRootId).toBeNull();

    rules = await db.templateAssignment.findMany({
      where: { pageType: "POST_DETAIL", scope: TemplateAssignmentScope.TYPE_DEFAULT },
    });
    expect(rules).toHaveLength(0);
    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("rejects a template that serves another page type", async () => {
    const productTemplate = await createTemplate("PRODUCT_DETAIL");

    await expect(
      caller.assignDefault({
        pageType: "POST_DETAIL",
        templateRootId: productTemplate.rootId,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects an unknown template", async () => {
    await expect(
      caller.assignDefault({
        pageType: "POST_DETAIL",
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("pageTemplatesRouter assignCategory", () => {
  it("writes a CATEGORY rule for a detail page type", async () => {
    const category = await createCategory();
    const template = await createTemplate();

    await caller.assignCategory({
      pageType: "POST_DETAIL",
      categoryId: category.id,
      templateRootId: template.rootId,
    });

    const rule = await db.templateAssignment.findFirstOrThrow({
      where: { postCategoryId: category.id },
    });
    expect(rule.pageType).toBe("POST_DETAIL");
    expect(rule.scope).toBe(TemplateAssignmentScope.CATEGORY);
    expect(rule.templateRootId).toBe(template.rootId);
    for (const pattern of POST_DETAIL_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("writes an ENTITY rule for an archive page type", async () => {
    const category = await createCategory();
    const template = await createTemplate("POST_CATEGORY_ARCHIVE");

    await caller.assignCategory({
      pageType: "POST_CATEGORY_ARCHIVE",
      categoryId: category.id,
      templateRootId: template.rootId,
    });

    const rule = await db.templateAssignment.findFirstOrThrow({
      where: { postCategoryId: category.id },
    });
    expect(rule.pageType).toBe("POST_CATEGORY_ARCHIVE");
    // The archive's entity is the category itself, so the override rides the
    // ENTITY level (ADR-0057 scope semantics).
    expect(rule.scope).toBe(TemplateAssignmentScope.ENTITY);
    expect(rule.templateRootId).toBe(template.rootId);
    for (const pattern of POST_CATEGORY_ARCHIVE_PATTERNS) {
      expect(revalidatePath).toHaveBeenCalledWith(pattern, "page");
    }
  });

  it("writes a CATEGORY rule for the product detail through its taxonomy", async () => {
    const productCategory = await createProductCategory();
    const template = await createTemplate("PRODUCT_DETAIL");

    await caller.assignCategory({
      pageType: "PRODUCT_DETAIL",
      categoryId: productCategory.id,
      templateRootId: template.rootId,
    });

    const rule = await db.templateAssignment.findFirstOrThrow({
      where: { productCategoryId: productCategory.id },
    });
    expect(rule.pageType).toBe("PRODUCT_DETAIL");
    expect(rule.scope).toBe(TemplateAssignmentScope.CATEGORY);
    expect(rule.templateRootId).toBe(template.rootId);
  });

  it("replaces and clears the override", async () => {
    const category = await createCategory();
    const first = await createTemplate();
    const second = await createTemplate();

    await caller.assignCategory({
      pageType: "POST_DETAIL",
      categoryId: category.id,
      templateRootId: first.rootId,
    });
    await caller.assignCategory({
      pageType: "POST_DETAIL",
      categoryId: category.id,
      templateRootId: second.rootId,
    });

    let rules = await db.templateAssignment.findMany({
      where: { postCategoryId: category.id },
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]?.templateRootId).toBe(second.rootId);

    await caller.assignCategory({
      pageType: "POST_DETAIL",
      categoryId: category.id,
      templateRootId: null,
    });

    rules = await db.templateAssignment.findMany({
      where: { postCategoryId: category.id },
    });
    expect(rules).toHaveLength(0);
  });

  it("rejects a category from the other taxonomy", async () => {
    const productCategory = await createProductCategory();
    const template = await createTemplate();

    await expect(
      caller.assignCategory({
        pageType: "POST_DETAIL",
        categoryId: productCategory.id,
        templateRootId: template.rootId,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects a template that serves another page type", async () => {
    const category = await createCategory();
    const productTemplate = await createTemplate("PRODUCT_DETAIL");

    await expect(
      caller.assignCategory({
        pageType: "POST_DETAIL",
        categoryId: category.id,
        templateRootId: productTemplate.rootId,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
