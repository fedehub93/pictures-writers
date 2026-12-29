import { describe, expect, it } from "vitest";

import { can } from "@/shared/lib/authorization";
import {
  PERMISSIONS,
  getPermissionAlternatives,
  getProcedurePermissions,
} from "@/shared/lib/permissions";

describe("authorization policy", () => {
  it("grants a permission present on the role", () => {
    expect(can(["posts.read", "posts.update"], "posts.update")).toBe(true);
  });

  it("denies a permission absent from the role", () => {
    expect(can(["posts.read"], "users.manage")).toBe(false);
  });

  it("maps read procedures to the parent area's read permission", () => {
    expect(getProcedurePermissions("posts.getMany")).toEqual(["posts.read"]);
  });

  it("maps productCategories.update through the area alias to its update permission", () => {
    expect(getProcedurePermissions("productCategories.update")).toEqual([
      PERMISSIONS.PRODUCT_CATEGORIES_UPDATE,
      "product-categories.manage",
    ]);
  });

  it("maps emailAccounts procedures through the area alias", () => {
    expect(getProcedurePermissions("emailAccounts.getMany")).toEqual([
      PERMISSIONS.EMAIL_ACCOUNTS_READ,
    ]);
    expect(getProcedurePermissions("emailAccounts.update")).toEqual([
      "email-accounts.update",
      PERMISSIONS.EMAIL_ACCOUNTS_MANAGE,
    ]);
  });

  it("allows manage-only modules to use their manage permission", () => {
    expect(getProcedurePermissions("forms.updateContent")).toEqual([
      "forms.update",
      "forms.manage",
    ]);
  });

  it("uses publish access for post scheduling but manage access for mail scheduling", () => {
    expect(getProcedurePermissions("posts.schedule")).toEqual(["posts.publish"]);
    expect(getProcedurePermissions("singleSends.schedule")).toEqual([
      "single-sends.manage",
    ]);
  });

  it("uses the area manage permission as a fallback for mutations", () => {
    expect(getProcedurePermissions("users.update")).toEqual([
      "users.update",
      "users.manage",
    ]);
    expect(getProcedurePermissions("users.getMany")).toEqual(["users.read"]);
  });

  it("maps siteRegions procedures to the site_layout permission area", () => {
    expect(getProcedurePermissions("siteRegions.getByKey")).toEqual([
      "site_layout.read",
    ]);
    expect(getProcedurePermissions("siteRegions.getCurrent")).toEqual([
      "site_layout.read",
    ]);
    expect(getProcedurePermissions("siteRegions.create")).toEqual([
      "site_layout.update",
      "site_layout.manage",
    ]);
    expect(getProcedurePermissions("siteRegions.update")).toEqual([
      "site_layout.update",
      "site_layout.manage",
    ]);
    expect(getProcedurePermissions("siteRegions.publish")).toEqual([
      "site_layout.publish",
    ]);
    expect(getProcedurePermissions("siteRegions.unpublish")).toEqual([
      "site_layout.publish",
    ]);
  });

  it("maps pageTemplates procedures to the page_templates permission area", () => {
    expect(getProcedurePermissions("pageTemplates.create")).toEqual([
      PERMISSIONS.PAGE_TEMPLATES_CREATE,
      "page_templates.manage",
    ]);
    expect(getProcedurePermissions("pageTemplates.update")).toEqual([
      PERMISSIONS.PAGE_TEMPLATES_UPDATE,
      "page_templates.manage",
    ]);
    expect(getProcedurePermissions("pageTemplates.publish")).toEqual([
      PERMISSIONS.PAGE_TEMPLATES_PUBLISH,
    ]);
    expect(getProcedurePermissions("pageTemplates.unpublish")).toEqual([
      PERMISSIONS.PAGE_TEMPLATES_PUBLISH,
    ]);
    expect(getProcedurePermissions("pageTemplates.delete")).toEqual([
      PERMISSIONS.PAGE_TEMPLATES_DELETE,
      "page_templates.manage",
    ]);
  });

  it("keeps read access exact while allowing manage as a mutation fallback", () => {
    expect(getPermissionAlternatives("users.read")).toEqual(["users.read"]);
    expect(getPermissionAlternatives("users.update")).toEqual([
      "users.update",
      "users.manage",
    ]);
  });
});
