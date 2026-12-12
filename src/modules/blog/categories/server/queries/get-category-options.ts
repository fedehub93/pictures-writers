import { db } from "@/shared/lib/db";

export type CategoryOption = {
  id: string;
  title: string;
  slug: string;
};

/**
 * The categories offered by authoring controls that filter a post collection.
 *
 * Blog categories are not publishable objects today: every Category row is
 * available as a post taxonomy, so the list is the full table ordered by title.
 */
export async function getCategoryOptions(): Promise<CategoryOption[]> {
  return db.category.findMany({
    select: { id: true, title: true, slug: true },
    orderBy: { title: "asc" },
  });
}
