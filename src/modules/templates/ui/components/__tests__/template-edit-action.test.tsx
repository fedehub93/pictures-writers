import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PERMISSIONS } from "@/shared/lib/permissions";
import { AuthorizationProvider } from "@/shared/providers/authorization-provider";

import { TemplateEditAction } from "../template-edit-action";

const renderWithPermissions = (permissionKeys: string[]) =>
  renderToStaticMarkup(
    <AuthorizationProvider permissionKeys={permissionKeys}>
      <TemplateEditAction rootId="root-1" />
    </AuthorizationProvider>,
  );

describe("TemplateEditAction", () => {
  it("links to the builder when the user can update templates", () => {
    const html = renderWithPermissions([PERMISSIONS.PAGE_TEMPLATES_UPDATE]);

    expect(html).toContain("Edit");
    expect(html).toContain('href="/admin/page-templates/root-1"');
  });

  it("renders nothing without the update permission", () => {
    const html = renderWithPermissions([PERMISSIONS.PAGE_TEMPLATES_READ]);

    expect(html).toBe("");
  });
});
