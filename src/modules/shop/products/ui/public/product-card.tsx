import Image from "next/image";
import Link from "next/link";

import { formatPrice } from "@/lib/format";
import type { LatestProduct } from "@/modules/shop/products/lib/latest-products";
import {
  isEbookMetadata,
  isServiceMetadata,
  isWebinarMetadata,
} from "@/modules/shop/products/types";

import { EbookCard } from "./ebook-card";
import { ServiceCard } from "./service-card";
import { WebinarCard } from "./webinar-card";

interface ProductCardProps {
  product: LatestProduct;
  /** Category slug the card links under when the product has none of its own. */
  categorySlug: string;
}

/**
 * One product rendered with the same card its shop type uses on the archive.
 *
 * The collection block and the hard-coded category listing share this switch
 * so a product reads the same wherever it appears.
 */
export const ProductCard = ({ product, categorySlug }: ProductCardProps) => {
  const resolvedCategorySlug = product.category?.slug ?? categorySlug;

  if (product.metadata && isWebinarMetadata(product.metadata)) {
    return (
      <WebinarCard
        title={product.title}
        categorySlug={resolvedCategorySlug}
        slug={product.slug}
        imageCover={product.imageCover}
        price={product.price ?? 0}
        discountedPrice={product.discountedPrice}
        lessons={product.metadata.lessons}
        isOpen={product.metadata.isOpen}
      />
    );
  }

  if (product.metadata && isEbookMetadata(product.metadata)) {
    return (
      <EbookCard
        title={product.title}
        categorySlug={resolvedCategorySlug}
        slug={product.slug}
        imageCover={product.imageCover}
        authorFirstName={product.metadata.author?.firstName ?? ""}
        authorLastName={product.metadata.author?.lastName ?? ""}
        price={product.price ?? 0}
        discountedPrice={product.discountedPrice}
      />
    );
  }

  if (product.metadata && isServiceMetadata(product.metadata)) {
    return (
      <ServiceCard
        title={product.title}
        categorySlug={resolvedCategorySlug}
        slug={product.slug}
        serviceType={product.metadata.serviceType}
        target={product.metadata.target}
        competitorPrice={product.metadata.competitorPrice}
        features={product.metadata.features}
        price={product.price}
      />
    );
  }

  const href = `/shop/${resolvedCategorySlug}/${product.slug}/` as const;

  return (
    <div className="mx-auto flex w-full max-w-[18rem] flex-col justify-center items-center rounded-lg overflow-hidden shadow-lg bg-primary-foreground">
      <div className="w-full border-b flex items-center justify-center group overflow-hidden h-60">
        <Link
          href={href}
          className="group-hover:scale-105 transition-all duration-700 h-full"
        >
          <Image
            src={product.imageCover?.url ?? ""}
            alt={product.imageCover?.altText ?? product.title}
            className="shadow-md group-hover:shadow-xl transition-all duration-700 w-full h-full object-cover"
            width={150}
            height={150}
          />
        </Link>
      </div>
      <div className="p-4 flex flex-col gap-y-2 text-center h-40">
        <div className="font-bold text-lg leading-5">{product.title}</div>
        <div className="flex flex-col text-xl font-extrabold">
          <div className="text-primary">
            {formatPrice(product.price ?? 0, true)}
          </div>
          {product.price !== product.discountedPrice && (
            <span className="text-xs line-through">
              {formatPrice(product.discountedPrice ?? 0, true)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
