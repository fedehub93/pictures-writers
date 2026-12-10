import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import { ProductAcquisitionMode } from "@/generated/prisma";
import type { WebinarMetadata } from "@/modules/shop/products/types";

import { ProductBottomCta } from "../product-bottom-cta";
import { WebinarSummary } from "../webinar/webinar-summary";

const UNAVAILABLE_PHRASE = "online non è al momento disponibile";

const data: WebinarMetadata = {
  type: "WEBINAR",
  seats: 20,
  platform: "Zoom",
  isOpen: true,
  lessons: [
    { date: "2026-12-10", startTime: "10:00", endTime: "11:00" },
  ],
};

function webinarSummary(checkoutAvailable: boolean) {
  return renderToStaticMarkup(
    <WebinarSummary
      id="product-root-1"
      title="Webinar"
      image={null}
      price={29.9}
      discountedPrice={29.9}
      acquisitionMode={ProductAcquisitionMode.PAID}
      data={data}
      showCta
      checkoutAvailable={checkoutAvailable}
    />,
  );
}

describe("webinar summary buy action", () => {
  it("renders the buy action when checkout is available", () => {
    const html = webinarSummary(true);

    expect(html).toContain("Acquista");
    expect(html).not.toContain(UNAVAILABLE_PHRASE);
  });

  it("renders the explanation and no buy action when checkout is unavailable", () => {
    const html = webinarSummary(false);

    expect(html).toContain(UNAVAILABLE_PHRASE);
    expect(html).not.toContain("Acquista");
  });
});

describe("mobile bottom bar call to action", () => {
  it("renders the buy action for a paid product when checkout is available", () => {
    const html = renderToStaticMarkup(
      <ProductBottomCta
        acquisitionMode={ProductAcquisitionMode.PAID}
        price={29.9}
        discountedPrice={29.9}
        checkoutAvailable
      />,
    );

    expect(html).toContain("Acquista ora");
    expect(html).not.toContain(UNAVAILABLE_PHRASE);
  });

  it("renders the explanation and no buy action when checkout is unavailable", () => {
    const html = renderToStaticMarkup(
      <ProductBottomCta
        acquisitionMode={ProductAcquisitionMode.PAID}
        price={29.9}
        discountedPrice={29.9}
        checkoutAvailable={false}
      />,
    );

    expect(html).toContain(UNAVAILABLE_PHRASE);
    expect(html).not.toContain("Acquista ora");
  });

  it("keeps the submission call to action for a form-based product", () => {
    const html = renderToStaticMarkup(
      <ProductBottomCta
        acquisitionMode={ProductAcquisitionMode.FORM}
        checkoutAvailable={false}
      />,
    );

    expect(html).not.toContain(UNAVAILABLE_PHRASE);
  });
});
