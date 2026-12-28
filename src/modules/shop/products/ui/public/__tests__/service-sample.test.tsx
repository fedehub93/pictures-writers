import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { ServiceSample } from "../service/service-sample";

describe("ServiceSample", () => {
  it("renders nothing when the service records no sample attachment", () => {
    const html = renderToStaticMarkup(
      <ServiceSample attachamentUrl="" sampleImageUrl={null} />,
    );

    expect(html).toBe("");
  });

  it("links the download button and the preview to the recorded attachment", () => {
    const html = renderToStaticMarkup(
      <ServiceSample
        attachamentUrl="/files/sample-report.pdf"
        sampleImageUrl="/media/sample-report.jpg"
      />,
    );

    expect(html).toContain("Guarda un esempio");
    expect((html.match(/href="\/files\/sample-report.pdf"/g) ?? []).length).toBe(
      2,
    );
    expect(html).toContain('src="/media/sample-report.jpg"');
    expect(html).not.toContain("scheda-di-valutazione");
  });

  it("falls back to a neutral document mockup without a sample image", () => {
    const html = renderToStaticMarkup(
      <ServiceSample attachamentUrl="/files/sample-report.pdf" />,
    );

    expect(html).toContain("Guarda un esempio");
    expect(html).toContain('href="/files/sample-report.pdf"');
    // No image at all: the mockup is drawn with plain elements.
    expect(html).not.toContain("<img");
  });
});
