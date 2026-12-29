import { describe, expect, it } from "vitest";

import {
  buildTemplateSampleHref,
  parseTemplateSampleId,
} from "../lib/template-sample-url";

describe("template sample URL state", () => {
  it("builds the builder URL with the picked sample id", () => {
    expect(
      buildTemplateSampleHref("/admin/page-templates/root-1/", "sample-2"),
    ).toBe("/admin/page-templates/root-1/?sample=sample-2");
  });

  it("encodes sample ids safely", () => {
    expect(
      buildTemplateSampleHref("/admin/page-templates/root-1", "a&b=c"),
    ).toBe("/admin/page-templates/root-1?sample=a%26b%3Dc");
  });

  it("parses only a single non-empty sample id and ignores malformed values", () => {
    expect(parseTemplateSampleId("sample-2")).toBe("sample-2");
    expect(parseTemplateSampleId("  sample-2  ")).toBe("sample-2");
    expect(parseTemplateSampleId(["sample-2"])).toBeNull();
    expect(parseTemplateSampleId("   ")).toBeNull();
    expect(parseTemplateSampleId(undefined)).toBeNull();
  });
});
