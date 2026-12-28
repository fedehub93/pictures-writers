"use client";

import { useState } from "react";
import type { PropsWithChildren } from "react";
import { BookOpenText, CalendarDays, Earth, Weight } from "lucide-react";

import { Badge } from "@/shared/ui/badge";
import { Separator } from "@/shared/ui/separator";
import { formatBytes, formatDate, formatPrice } from "@/lib/format";
import type { FormRootInstance } from "@/modules/forms/builder/types/core";
import { EbookFormat } from "@/modules/shop/products/types";

import { FreeDigitalDownloadModal } from "@/app/(home)/_components/modals/free-digital-download-modal";
import { BuyButton } from "./buy-button";
import { BoxInfo } from "./box-info";
import { ProductAcquisitionMode } from "@/generated/prisma";

interface EbookInfoProps extends PropsWithChildren {
  rootId: string;
  slug: string;
  formId: string | null;
  formContent?: FormRootInstance | null;
  formGtmEventName?: string | null;
  title: string;
  imageCoverUrl: string;
  acquisitionMode: ProductAcquisitionMode;
  price: number | null;
  discountedPrice: number | null;
  formats: EbookFormat[];
  author: {
    id: string;
    firstName: string;
    lastName: string;
    imageUrl: string;
  } | null;
  edition?: string;
  publishedAt?: Date | null;
  /** The Installation's name, forwarded to the download modal's consent line. */
  siteName: string | null;
}

export const EbookInfo = ({
  rootId,
  slug,
  formId,
  formContent,
  formGtmEventName,
  title,
  acquisitionMode,
  imageCoverUrl,
  price,
  discountedPrice,
  formats,
  publishedAt,
  author,
  edition,
  siteName,
  children,
}: EbookInfoProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex flex-col space-y-2">
      <div>
        <Badge>Scaricato più di 500 volte</Badge>
      </div>
      <div>
        <h1 className="text-4xl">{title}</h1>
        <div className="flex justify-between">
          <p className="text-muted-foreground text-sm">
            di {author?.firstName} {author?.lastName}
          </p>
          {edition && (
            <p className="text-muted-foreground text-sm">{edition}</p>
          )}
        </div>
      </div>
      <div>
        {price !== discountedPrice && (
          <span className="text-xs line-through text-black">
            {formatPrice(discountedPrice!, true)}
          </span>
        )}
        <span className="text-xl font-extrabold text-primary">
          {formatPrice(price!, true)}
        </span>
      </div>
      <Separator />
      <div>{children}</div>
      <Separator />
      <div className="flex justify-between items-center">
        <p>
          Formato: <span className="font-bold">PDF</span>
        </p>
        {acquisitionMode === ProductAcquisitionMode.FORM && formId && (
          <BuyButton setIsOpen={setIsOpen} />
        )}
      </div>
      <Separator />
      <div className="flex flex-wrap gap-x-16 gap-y-4">
        <BoxInfo
          label="Lunghezza"
          value={`${formats[0].pages} pagine`}
          Icon={BookOpenText}
        />
        <BoxInfo label="Lingua" value="Italiano" Icon={Earth} />
        <BoxInfo
          label="Pubblicazione"
          value={
            publishedAt ? formatDate({ date: publishedAt, month: "short" }) : ""
          }
          Icon={CalendarDays}
        />
        <BoxInfo
          label="Dimensione"
          value={formatBytes(formats[0].size)}
          Icon={Weight}
        />
      </div>
      <Separator />
      {acquisitionMode === ProductAcquisitionMode.FORM && formId && (
        <FreeDigitalDownloadModal
          rootId={rootId}
          formId={formId}
          content={formContent}
          gtmEventName={formGtmEventName}
          productSlug={slug}
          title={title}
          imageCoverUrl={imageCoverUrl}
          isOpen={isOpen}
          setIsOpen={setIsOpen}
          siteName={siteName}
        />
      )}
    </div>
  );
};
