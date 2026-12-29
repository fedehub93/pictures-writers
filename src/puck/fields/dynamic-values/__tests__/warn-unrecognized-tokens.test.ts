import { describe, expect, it, vi } from "vitest";

const toast = vi.hoisted(() => ({
  warning: vi.fn(),
}));

vi.mock("sonner", () => ({ toast }));

import { readDynamicPickerSources } from "../metadata";
import {
  formatUnrecognizedTokensWarning,
  warnUnrecognizedDynamicTokens,
} from "../warn-unrecognized-tokens";

const SOURCES = [
  {
    key: "post.title",
    label: "Title",
    group: "Post" as const,
    category: "text" as const,
    preview: "The Shining",
  },
  {
    key: "settings.siteName",
    label: "Site name",
    group: "Site" as const,
    category: "text" as const,
    preview: "Pictures Writers",
  },
];

describe("readDynamicPickerSources", () => {
  it("reads the validated catalog from Puck metadata", () => {
    expect(
      readDynamicPickerSources({ dynamicValues: { sources: SOURCES } }),
    ).toEqual(SOURCES);
  });

  it("drops malformed entries and degrades to an empty catalog", () => {
    expect(readDynamicPickerSources(undefined)).toEqual([]);
    expect(
      readDynamicPickerSources({
        dynamicValues: {
          sources: [
            ...SOURCES,
            { key: "bad.group", label: "Bad", group: "Other", category: "text", preview: "" },
            { key: "bad.category", label: "Bad", group: "Post", category: "number", preview: "" },
            { key: "missing.preview", label: "Missing", group: "Post", category: "text" },
            null,
          ],
        },
      }),
    ).toEqual(SOURCES);
  });
});

describe("warnUnrecognizedDynamicTokens", () => {
  it("names every unknown token and keeps going", () => {
    toast.warning.mockClear();

    const unknown = warnUnrecognizedDynamicTokens(
      {
        content: [
          {
            props: {
              text: "<p>{{ post.title }} by {{ post.autor }}</p>",
              label: "{{ post.titl }} on {{ settings.siteName }}",
            },
          },
        ],
      },
      { dynamicValues: { sources: SOURCES } },
    );

    expect(unknown).toEqual(["post.autor", "post.titl"]);
    expect(toast.warning).toHaveBeenCalledTimes(1);
    const message = toast.warning.mock.calls[0]?.[0] as string;
    expect(message).toContain("{{ post.autor }}");
    expect(message).toContain("{{ post.titl }}");
    expect(message).not.toContain("{{ post.title }}");
    expect(message).toContain("literal");
  });

  it("does not warn when every token is in the registry or the catalog is absent", () => {
    toast.warning.mockClear();

    expect(
      warnUnrecognizedDynamicTokens(
        { content: [{ props: { text: "<p>{{ post.title }}</p>" } }] },
        { dynamicValues: { sources: SOURCES } },
      ),
    ).toEqual([]);
    expect(
      warnUnrecognizedDynamicTokens(
        { content: [{ props: { text: "<p>{{ post.typo }}</p>" } }] },
        undefined,
      ),
    ).toEqual([]);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("formats singular and plural warnings", () => {
    expect(formatUnrecognizedTokensWarning(["post.titl"])).toContain(
      "Unrecognized token {{ post.titl }}",
    );
    expect(
      formatUnrecognizedTokensWarning(["post.titl", "post.autor"]),
    ).toContain("Unrecognized tokens {{ post.titl }}, {{ post.autor }}");
  });
});
