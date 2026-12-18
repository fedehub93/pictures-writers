import { db } from "@/shared/lib/db";

export type SettingsFixture = {
  id: string;
  restore: () => Promise<void>;
};

/**
 * Gives a test file the singleton Settings row without leaving its changes in
 * the worker's cloned database: restores the fields it read, or deletes the
 * row and its Seo when the clone started without one.
 */
export async function acquireSettingsFixture(): Promise<SettingsFixture> {
  const existing = await db.settings.findFirst({
    select: { id: true, siteName: true, logoUrl: true },
  });

  if (existing) {
    return {
      id: existing.id,
      async restore() {
        await db.settings.update({
          where: { id: existing.id },
          data: { siteName: existing.siteName, logoUrl: existing.logoUrl },
        });
      },
    };
  }

  const seo = await db.seo.create({
    data: { title: "Pictures Writers", version: 1 },
  });
  const created = await db.settings.create({
    data: { siteName: "Pictures Writers", seoId: seo.id },
    select: { id: true },
  });

  return {
    id: created.id,
    async restore() {
      await db.settings.delete({ where: { id: created.id } });
      await db.seo.delete({ where: { id: seo.id } });
    },
  };
}
