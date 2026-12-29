import Image from "next/image";
import Link from "next/link";
import { Route } from "next";
import { CheckIcon, Euro, Sofa } from "lucide-react";

import { ProductType } from "@/generated/prisma";
import {
  isServiceMetadata,
  isWebinarMetadata,
} from "@/modules/shop/products/types";
import { formatPrice } from "@/lib/format";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";

export type WidgetProductViewItem = {
  title: string;
  slug: string;
  type: ProductType;
  price: number | null;
  category: { slug: string } | null;
  imageCover: { url: string } | null;
  metadata: unknown;
  availableSeats?: number;
};

interface WidgetProductViewProps {
  label: string;
  products: WidgetProductViewItem[];
}

/**
 * Pure markup of the sidebar product widget. Shared by the legacy server
 * widget (which queries the products) and the template Widget sidebar block
 * (which receives a server snapshot for the canvas).
 */
export const WidgetProductView = ({
  label,
  products,
}: WidgetProductViewProps) => {
  return (
    <div className="w-full bg-white px-6 pt-8 pb-6 shadow-md flex flex-col gap-y-2">
      <h3 className="mb-2 text-sm font-extrabold uppercase">{label}</h3>
      <div className="flex flex-col">
        {products
          .filter((p) => p.category)
          .map((product) => {
            const categorySlug = product.category!.slug as
              | "ebooks"
              | "webinars";
            const availableSeats = product.availableSeats ?? 0;

            return (
              <div key={product.title}>
                <Link
                  key={product.title}
                  href={`/shop/${categorySlug}/${product.slug}`}
                  prefetch={false}
                  className="flex items-center md:items-start text-gray-600  flex-col group"
                >
                  {product.imageCover ? (
                    <Image
                      src={product.imageCover.url}
                      alt="eBook gratuito sull'introduzione alla sceneggiatura cinematografica"
                      width={200}
                      height={400}
                      sizes="(max-width: 1280px) 90vw, 20vw"
                      className="mx-auto w-full group-hover:scale-[1.02] group-hover:shadow-lg duration-700"
                      quality={75}
                    />
                  ) : null}
                </Link>
                {product.type === ProductType.WEBINAR &&
                  isWebinarMetadata(product.metadata) &&
                  typeof product.availableSeats === "number" && (
                    <div className="flex flex-col gap-y-4 text-sm mt-2">
                      <div className="font-bold text-center text-lg leading-5 hover:text-primary">
                        {product.title}
                      </div>
                      <div className="flex flex-col flex-wrap gap-y-2 text-sm text-muted-foreground">
                        <div className="grid grid-cols-2 gap-x-4">
                          <div className="flex items-center gap-x-2">
                            <Sofa className="h-4 w-4" />
                            Posti: {product.metadata.seats}
                          </div>
                          <div
                            className={cn(
                              "flex items-center gap-x-2 text-primary underline font-semibold",
                              availableSeats < 1 && "text-destructive",
                            )}
                          >
                            <Sofa className="h-4 w-4" />
                            Disponibili: {availableSeats}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4">
                          <div className="flex items-center gap-x-2">
                            <Euro className="h-4 w-4" />
                            Costo: {formatPrice(product.price!, true)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col text-xl font-extrabold mt-2">
                        {availableSeats ? (
                          <Button
                            asChild
                            size="sm"
                            className="w-1/2 self-center"
                          >
                            <Link
                              href={`/shop/${categorySlug}/${product.slug}`}
                              prefetch={false}
                            >
                              Scopri
                            </Link>
                          </Button>
                        ) : null}
                        {!availableSeats && (
                          <div className="text-white self-center text-center w-3/4 text-2xl font-bold bg-destructive p-1 px-2 rounded-md">
                            Posti esauriti
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                {product.type === ProductType.SERVICE &&
                  isServiceMetadata(product.metadata) && (
                    <div className="group flex flex-col space-y-4">
                      <div className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                        {product.title}
                      </div>

                      <div className="p-5 bg-muted rounded-2xl border border-primary/5">
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="text-3xl font-black text-foreground">
                            €{product.price}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                          Prezzo Competitor:{" "}
                          <span className="line-through decoration-primary/50">
                            €{product.metadata.competitorPrice}
                          </span>
                        </p>
                      </div>

                      <div className="grow">
                        <p className="text-xs font-bold text-foreground uppercase tracking-widest mb-4">
                          Riceverai:
                        </p>
                        <ul className="space-y-3">
                          {product.metadata.features.slice(0, 3).map((f, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-3 text-sm text-secondary-foreground"
                            >
                              <CheckIcon className="size-6 text-primary" />
                              <span className="line-clamp-2">
                                {f.description}
                              </span>
                            </li>
                          ))}
                          {product.metadata.features.length > 3 && (
                            <li className="text-xs text-primary font-bold ml-8">
                              + altro ancora...
                            </li>
                          )}
                        </ul>
                      </div>

                      <Button
                        asChild
                        type="button"
                        className="bg-foreground hover:bg-primary font-bold transition-colors shadow-lg"
                      >
                        <Link prefetch={false} href={product.slug as Route}>
                          Vedi Dettagli
                        </Link>
                      </Button>
                    </div>
                  )}
              </div>
            );
          })}
      </div>
    </div>
  );
};
