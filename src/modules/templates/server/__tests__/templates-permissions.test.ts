import { describe, expect, it } from "vitest";

import { db } from "@/shared/lib/db";
import { PERMISSIONS } from "@/shared/lib/permissions";

const PAGE_TEMPLATES_PERMISSIONS = [
  PERMISSIONS.PAGE_TEMPLATES_READ,
  PERMISSIONS.PAGE_TEMPLATES_CREATE,
  PERMISSIONS.PAGE_TEMPLATES_UPDATE,
  PERMISSIONS.PAGE_TEMPLATES_DELETE,
  PERMISSIONS.PAGE_TEMPLATES_PUBLISH,
];

describe("page templates permissions", () => {
  it("registers every permission key in the catalog", async () => {
    const permissions = await db.permission.findMany({
      where: { key: { in: PAGE_TEMPLATES_PERMISSIONS } },
    });

    expect(permissions.map(({ key }) => key).sort()).toEqual(
      [...PAGE_TEMPLATES_PERMISSIONS].sort(),
    );
  });

  it.each(["ADMIN", "EDITOR"])(
    "assigns every permission key to the %s role",
    async (roleKey) => {
      const role = await db.role.findUniqueOrThrow({
        where: { key: roleKey },
        include: { permissions: { include: { permission: true } } },
      });
      const keys = role.permissions.map(({ permission }) => permission.key);

      for (const key of PAGE_TEMPLATES_PERMISSIONS) {
        expect(keys).toContain(key);
      }
    },
  );
});
