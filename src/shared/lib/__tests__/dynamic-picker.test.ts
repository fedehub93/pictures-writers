import { describe, expect, it } from "vitest";

import { defineDynamicSource } from "@/shared/lib/dynamic-source-definitions";
import { buildDynamicPickerSources } from "@/shared/lib/dynamic-picker";
import {
  dynamicTextSource,
  dynamicUrlSource,
} from "@/shared/lib/dynamic-sources";
import {
  findOpenDynamicTokenFragment,
  findUnknownDynamicTokensInText,
  findUnknownDynamicTokensInValue,
  resolveDynamicTokensWithPreviews,
} from "@/shared/lib/dynamic-token-grammar";

const definitions = [
  defineDynamicSource({
    key: "post.title",
    label: "Title",
    group: "Post",
    category: "text",
    formatter: (value: string) => value,
  }),
  defineDynamicSource({
    key: "post.url",
    label: "Post URL",
    group: "Post",
    category: "url",
    formatter: (value: string) => value,
  }),
  defineDynamicSource({
    key: "settings.siteName",
    label: "Site name",
    group: "Site",
    category: "text",
    formatter: (value: string) => value,
  }),
];

describe("dynamic picker catalog", () => {
  it("builds rows from the registry definitions with the sample preview", () => {
    const catalog = buildDynamicPickerSources(definitions, {
      "post.title": dynamicTextSource("The Shining"),
      "post.url": dynamicUrlSource("/the-shining/"),
      "settings.siteName": dynamicTextSource("Pictures Writers"),
    });

    expect(catalog).toEqual([
      {
        key: "post.title",
        label: "Title",
        group: "Post",
        category: "text",
        preview: "The Shining",
      },
      {
        key: "post.url",
        label: "Post URL",
        group: "Post",
        category: "url",
        preview: "/the-shining/",
      },
      {
        key: "settings.siteName",
        label: "Site name",
        group: "Site",
        category: "text",
        preview: "Pictures Writers",
      },
    ]);
  });

  it("keeps every registered source even when the sample value is missing", () => {
    const catalog = buildDynamicPickerSources(definitions, {});

    expect(catalog.map((source) => source.key)).toEqual([
      "post.title",
      "post.url",
      "settings.siteName",
    ]);
    expect(catalog.every((source) => source.preview === "")).toBe(true);
  });

  it("deduplicates a key declared twice", () => {
    const duplicate = defineDynamicSource({
      key: "post.title",
      label: "Duplicate title",
      group: "Post",
      category: "text",
      formatter: (value: string) => value,
    });

    const catalog = buildDynamicPickerSources([...definitions, duplicate], {});

    expect(catalog.filter((source) => source.key === "post.title")).toHaveLength(
      1,
    );
    expect(catalog[0]?.label).toBe("Title");
  });

});

describe("open token typeahead fragment", () => {
  it("finds an unclosed {{ fragment before the caret", () => {
    expect(findOpenDynamicTokenFragment("Read {{")).toEqual({
      start: 5,
      query: "",
    });
    expect(findOpenDynamicTokenFragment("Read {{ site")).toEqual({
      start: 5,
      query: "site",
    });
  });

  it("ignores escaped, single-brace and already-closed fragments", () => {
    expect(findOpenDynamicTokenFragment("\\{{ post.title")).toBeNull();
    expect(findOpenDynamicTokenFragment("Read {{ post.title }")).toBeNull();
    expect(findOpenDynamicTokenFragment("Read {{ post.title }}")).toBeNull();
  });

  it("ignores a fragment whose caret is inside a complete token", () => {
    expect(
      findOpenDynamicTokenFragment("Read {{ post.t", "itle }} now"),
    ).toBeNull();
    expect(
      findOpenDynamicTokenFragment("Read {{ post.t", " then {{ other }}"),
    ).toEqual({ start: 5, query: "post.t" });
  });
});

describe("unknown token detection", () => {
  const known = new Set(["post.title", "settings.siteName"]);

  it("names only tokens outside the closed registry, unique and in order", () => {
    expect(
      findUnknownDynamicTokensInText(
        "{{ post.title }} {{ post.titl }} {{ post.titl }} {{ settings.siteName }}",
        known,
      ),
    ).toEqual(["post.titl"]);
  });

  it("skips reserved \\{{ escape syntax", () => {
    expect(findUnknownDynamicTokensInText("\\{{ post.typo }}", known)).toEqual(
      [],
    );
  });

  it("walks nested props, arrays, content HTML and whole-value unions", () => {
    const unknown = findUnknownDynamicTokensInValue(
      {
        content: [
          {
            props: {
              text: "<p>Read {{ post.missing }}</p>",
              label: "By {{ post.author }}",
              image: { kind: "dynamic", sourceKey: "post.cover" },
              link: { type: "dynamic", sourceKey: "post.unknownUrl" },
            },
          },
        ],
      },
      known,
    );

    expect(unknown).toEqual([
      "post.missing",
      "post.author",
      "post.cover",
      "post.unknownUrl",
    ]);
  });

  it("previews known tokens while leaving unknown and escaped ones literal", () => {
    const previews = new Map([
      ["post.title", "The Shining"],
      ["settings.siteName", "Pictures Writers"],
    ]);

    expect(
      resolveDynamicTokensWithPreviews(
        "{{ post.title }} on {{ settings.siteName }} — {{ post.unknown }} — \\{{ post.title }}",
        previews,
      ),
    ).toBe(
      "The Shining on Pictures Writers — {{ post.unknown }} — \\{{ post.title }}",
    );
  });

  it("does not re-tokenize a preview that happens to contain braces", () => {
    const previews = new Map([["post.title", "{{ settings.siteName }}"]]);

    expect(resolveDynamicTokensWithPreviews("{{ post.title }}", previews)).toBe(
      "{{ settings.siteName }}",
    );
  });
});
