import { describe, expect, it } from "vitest";

import {
  CSS_ID_MAX_LENGTH,
  findDuplicateCssId,
  getLayoutCssId,
  normalizeCssId,
} from "../lib/css-id";

describe("normalizeCssId", () => {
  it("removes the leading hash the author may type", () => {
    expect(normalizeCssId("#testimonials")).toBe("testimonials");
    expect(normalizeCssId("##testimonials")).toBe("testimonials");
  });

  it("lowercases the fragment", () => {
    expect(normalizeCssId("Testimonials")).toBe("testimonials");
  });

  it("keeps letters, digits and hyphens only", () => {
    expect(normalizeCssId("hero section_2.v2")).toBe("herosection2v2");
    expect(normalizeCssId("hero-2")).toBe("hero-2");
  });

  it("rejects a fragment that does not start with a letter", () => {
    // It is not retargeted: `2faq` must not silently become `#faq`.
    expect(normalizeCssId("2testimonials")).toBeUndefined();
    expect(normalizeCssId("-hero")).toBeUndefined();
    expect(normalizeCssId("42")).toBeUndefined();
    expect(normalizeCssId("hero2")).toBe("hero2");
  });

  it("caps the fragment at the practical maximum", () => {
    const fragment = normalizeCssId(`a${"b".repeat(CSS_ID_MAX_LENGTH + 10)}`);

    expect(fragment).toHaveLength(CSS_ID_MAX_LENGTH);
  });

  it("treats an empty or non-string value as absent", () => {
    expect(normalizeCssId("")).toBeUndefined();
    expect(normalizeCssId("   ")).toBeUndefined();
    expect(normalizeCssId("#")).toBeUndefined();
    expect(normalizeCssId(undefined)).toBeUndefined();
    expect(normalizeCssId(42)).toBeUndefined();
  });
});

describe("getLayoutCssId", () => {
  it("reads and re-normalizes the value stored beside the breakpoints", () => {
    expect(getLayoutCssId({ desktop: {}, cssId: "#Testimonials" })).toBe(
      "testimonials",
    );
  });

  it("emits nothing for a missing or malformed value", () => {
    expect(getLayoutCssId(undefined)).toBeUndefined();
    expect(getLayoutCssId({ desktop: {} })).toBeUndefined();
    expect(getLayoutCssId({ cssId: "123" })).toBeUndefined();
    expect(getLayoutCssId({ cssId: 42 })).toBeUndefined();
  });
});

describe("findDuplicateCssId", () => {
  const block = (id: string, layout: Record<string, unknown>) => ({
    type: "Text",
    props: { id, text: "Text", layout },
  });

  it("accepts unique IDs", () => {
    const data = {
      content: [
        block("a", { cssId: "hero" }),
        block("b", { cssId: "testimonials" }),
      ],
    };

    expect(findDuplicateCssId(data)).toBeUndefined();
  });

  it("reports the fragment used twice", () => {
    const data = {
      content: [
        block("a", { cssId: "testimonials" }),
        block("b", { cssId: "testimonials" }),
      ],
    };

    expect(findDuplicateCssId(data)).toBe("testimonials");
  });

  it("compares the normalized value, not the raw one", () => {
    const data = {
      content: [
        block("a", { cssId: "#Testimonials" }),
        block("b", { cssId: "testimonials" }),
      ],
    };

    expect(findDuplicateCssId(data)).toBe("testimonials");
  });

  it("walks nested slots and zones", () => {
    const data = {
      root: {},
      content: [
        {
          type: "Container",
          props: {
            id: "outer",
            layout: { cssId: "section" },
            items: [
              {
                type: "TopBar",
                props: {
                  id: "bar",
                  content: [block("inner", { cssId: "section" })],
                },
              },
            ],
          },
        },
      ],
      zones: {
        "footer-zone": [block("zone-block", { cssId: "section" })],
      },
    };

    expect(findDuplicateCssId(data)).toBe("section");
  });

  it("ignores malformed stored values", () => {
    const data = {
      content: [
        block("a", { cssId: "123" }),
        block("b", { cssId: "#" }),
        block("c", { cssId: "valid" }),
      ],
    };

    expect(findDuplicateCssId(data)).toBeUndefined();
  });

  it("counts only the block's own Layout value, not one nested in a breakpoint", () => {
    const data = {
      content: [
        block("a", { desktop: { cssId: "same" } }),
        block("b", { desktop: { cssId: "same" } }),
      ],
    };

    expect(findDuplicateCssId(data)).toBeUndefined();
  });

  it("reads the Layout value from the canonical style base", () => {
    const styledBlock = (id: string, cssId: string) => ({
      type: "Text",
      props: {
        id,
        text: "Text",
        styles: { base: { layout: { cssId } } },
      },
    });

    expect(
      findDuplicateCssId({
        content: [
          styledBlock("a", "testimonials"),
          styledBlock("b", "#Testimonials"),
        ],
      }),
    ).toBe("testimonials");
  });
});
