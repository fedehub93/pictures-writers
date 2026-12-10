import { TiptapContent } from "@/types";
import { ProductAcquisitionMode } from "@/generated/prisma";
import { WebinarMetadata } from "@/modules/shop/products/types";

import { FaqSection } from "@/shared/components/faq-section";
import { Separator } from "@/shared/ui/separator";

import { WebinarInfo } from "./webinar-info";
import { WebinarSummary } from "./webinar-summary";

import { ProductBottomCta } from "../product-bottom-cta";
import { ProductReviews } from "@/modules/reviews";

interface WebinarProps {
  id: string;
  title: string;
  tiptapDescription: TiptapContent;
  image: {
    url: string;
    altText: string | null;
    metadata: PrismaJson.MediaMetadata;
  } | null;
  price: number | null;
  discountedPrice: number | null;
  acquisitionMode: ProductAcquisitionMode;
  data: WebinarMetadata;
  reviews: {
    id: string;
    reviewerName: string | null;
    role: string | null;
    rating: number;
    comment: string | null;
    date: Date;
    verifiedPurchase: boolean;
  }[];
  faqs: { question: string; answer: string }[];
  checkoutAvailable?: boolean;
}

export const Webinar = ({
  id,
  title,
  tiptapDescription,
  image,
  price,
  discountedPrice,
  acquisitionMode,
  data,
  reviews,
  faqs,
  checkoutAvailable = false,
}: WebinarProps) => {
  return (
    <>
      <div className="col-span-2 grid grid-cols-12 gap-x-4 space-y-8">
        <div className="col-span-full lg:col-span-8 lg:w-11/12 flex flex-col space-y-8">
          <WebinarInfo
            title={title}
            imageCover={image}
            tiptapDescription={tiptapDescription}
          />
          <Separator />
          <ProductReviews testimonials={reviews} />
          {faqs.length && <FaqSection faqs={faqs} />}
        </div>

        <div id="summary" className="col-span-full lg:col-span-4 relative">
          <WebinarSummary
            id={id}
            title={title}
            image={image}
            price={price}
            discountedPrice={discountedPrice}
            acquisitionMode={acquisitionMode}
            data={data}
            showCta
            checkoutAvailable={checkoutAvailable}
          />
        </div>
      </div>

      <ProductBottomCta
        acquisitionMode={acquisitionMode}
        ctaLabel="Vai alla submission"
        price={price}
        discountedPrice={discountedPrice}
        checkoutAvailable={checkoutAvailable}
      />
    </>
  );
};
