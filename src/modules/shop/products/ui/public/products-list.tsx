import type { GetProductsPaginatedByFiltersReturn } from "@/modules/shop/products/server/queries";

import { ProductCard } from "./product-card";

interface ProductsListProps {
  categorySlug: string;
  products: GetProductsPaginatedByFiltersReturn["products"];
}

export const ProductsList = ({ categorySlug, products }: ProductsListProps) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} categorySlug={categorySlug} />
      ))}
    </div>
  );
};
