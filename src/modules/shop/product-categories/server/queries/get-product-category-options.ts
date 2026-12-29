import { db } from "@/shared/lib/db";

import type { ProductCategoryOption } from "../../lib/category-option";

export type { ProductCategoryOption };

export async function getProductCategoryOptions(): Promise<
  ProductCategoryOption[]
> {
  return db.productCategory.findMany({
    select: { id: true, title: true, slug: true },
    orderBy: { title: "asc" },
  });
}
