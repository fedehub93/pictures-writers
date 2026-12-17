import { describe, expect, it } from "vitest";

import { getImageSizes } from "../blocks/Image/image-sizes";

describe("getImageSizes", () => {
  it("falls back to 100vw when no width is authored", () => {
    expect(getImageSizes()).toBe("100vw");
    expect(getImageSizes({})).toBe("100vw");
    expect(getImageSizes({ desktop: {} })).toBe("100vw");
  });

  it("maps a percentage to the same numeric vw", () => {
    expect(getImageSizes({ desktop: { width: "50%" } })).toBe("50vw");
    expect(getImageSizes({ desktop: { width: "33.5%" } })).toBe("33.5vw");
    expect(getImageSizes({ desktop: { width: "100%" } })).toBe("100vw");
  });

  it("keeps a valid fixed CSS length", () => {
    expect(getImageSizes({ desktop: { width: "400px" } })).toBe("400px");
    expect(getImageSizes({ desktop: { width: "20rem" } })).toBe("20rem");
    expect(getImageSizes({ desktop: { width: "50vw" } })).toBe("50vw");
    expect(getImageSizes({ desktop: { width: " 400px " } })).toBe("400px");
  });

  it("falls back to 100vw for auto, fit-content, empty and unconvertible values", () => {
    expect(getImageSizes({ desktop: { width: "auto" } })).toBe("100vw");
    expect(getImageSizes({ desktop: { width: "fit-content" } })).toBe("100vw");
    expect(getImageSizes({ desktop: { width: "" } })).toBe("100vw");
    expect(getImageSizes({ desktop: { width: "   " } })).toBe("100vw");
    expect(getImageSizes({ desktop: { width: "calc(100% - 2rem)" } })).toBe(
      "100vw",
    );
    expect(getImageSizes({ desktop: { width: "max-content" } })).toBe("100vw");
    expect(getImageSizes({ desktop: { width: "wide" } })).toBe("100vw");
  });

  it("lets narrower breakpoints inherit a wider authored width", () => {
    expect(
      getImageSizes({
        desktop: { width: "50%" },
        tablet: {},
        mobile: { width: "" },
      }),
    ).toBe("50vw");
  });

  it("emits media conditions from the breakpoint ladder when widths differ", () => {
    expect(
      getImageSizes({
        desktop: { width: "50%" },
        tablet: { width: "80%" },
        mobile: { width: "100%" },
      }),
    ).toBe(
      "(min-width: 1024px) 50vw, (min-width: 768px) 80vw, 100vw",
    );
  });

  it("omits conditions whose value matches the next narrower breakpoint", () => {
    expect(
      getImageSizes({
        desktop: { width: "50%" },
        tablet: { width: "80%" },
      }),
    ).toBe("(min-width: 1024px) 50vw, 80vw");
    expect(
      getImageSizes({
        desktop: { width: "50%" },
        mobile: { width: "400px" },
      }),
    ).toBe("(min-width: 768px) 50vw, 400px");
    expect(
      getImageSizes({
        tablet: { width: "80%" },
      }),
    ).toBe("(min-width: 1024px) 100vw, 80vw");
  });

  it("treats an explicit auto at a narrower breakpoint as a reset", () => {
    expect(
      getImageSizes({
        desktop: { width: "50%" },
        tablet: { width: "auto" },
      }),
    ).toBe("(min-width: 1024px) 50vw, 100vw");
  });

  it("inherits an unconvertible wider width as the fallback until overridden", () => {
    expect(
      getImageSizes({
        desktop: { width: "fit-content" },
        mobile: { width: "300px" },
      }),
    ).toBe("(min-width: 768px) 100vw, 300px");
  });
});
