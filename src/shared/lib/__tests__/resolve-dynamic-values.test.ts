import { describe, expect, it } from "vitest";

import { formatDate, formatPrice } from "@/shared/lib/format";

import {
  dynamicImageSource,
  dynamicTextSource,
  dynamicUrlSource,
  type DynamicSources,
} from "@/shared/lib/dynamic-sources";
import { resolveDynamicValuesInPuckData } from "@/shared/lib/resolve-dynamic-values";

const PUBLISHED_AT = new Date("2026-12-12T10:00:00Z");

const sources: DynamicSources = {
  "post.title": dynamicTextSource("The Shining"),
  "post.summary": dynamicTextSource("Tom & Jerry"),
  "post.authors": dynamicTextSource("Federico, Maya"),
  "post.publishedAt": dynamicTextSource(
    formatDate({ date: PUBLISHED_AT }),
  ),
  "post.cover": dynamicImageSource({
    src: "/media/the-shining.jpg",
    alt: "The Shining cover",
  }),
  "post.url": dynamicUrlSource("/the-shining/"),
  "post.nothing": dynamicTextSource(null),
  "product.price": dynamicTextSource(formatPrice(19.9)),
  "settings.siteName": dynamicTextSource("Pictures Writers"),
  "settings.social.youtube": dynamicUrlSource(
    "https://www.youtube.com/@pictureswriters",
  ),
};

describe("resolveDynamicValuesInPuckData", () => {
  it("resolves tokens in plain props, arrays, slots and zones without mutating the input", () => {
    const document = {
      root: { title: "Read {{ post.title }}" },
      content: [
        {
          type: "Text",
          props: { id: "one", label: "Read {{ post.title }} by {{ post.authors }}" },
        },
        {
          type: "Container",
          props: {
            id: "two",
            items: [
              { props: { label: "{{ settings.siteName }}" } },
              { props: { labels: ["{{ post.title }}", "plain"] } },
            ],
          },
        },
      ],
      zones: {
        "container:slot": [
          { props: { label: "About {{ settings.siteName }}" } },
        ],
      },
    };

    const resolved = resolveDynamicValuesInPuckData(document, sources);

    const container = resolved.content[1]!.props as {
      items: { props: { label?: string; labels?: string[] } }[];
    };

    expect(resolved.root.title).toBe("Read The Shining");
    expect(resolved.content[0]!.props.label).toBe(
      "Read The Shining by Federico, Maya",
    );
    expect(container.items[0]!.props.label).toBe("Pictures Writers");
    expect(container.items[1]!.props.labels).toEqual([
      "The Shining",
      "plain",
    ]);
    expect(resolved.zones["container:slot"]![0]!.props.label).toBe(
      "About Pictures Writers",
    );

    // The stored document keeps its raw tokens.
    expect(document.content[0]!.props.label).toBe(
      "Read {{ post.title }} by {{ post.authors }}",
    );
  });

  it("resolves tokens inside a Content field's HTML text nodes and keeps marks and tags intact", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Text",
            props: {
              text: "<p>Read <strong>{{ post.title }}</strong> today.</p>",
            },
          },
          {
            type: "Heading",
            props: {
              text: '<p><a href="/blog/">More {{ post.title }}</a></p>',
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.text).toBe(
      "<p>Read <strong>The Shining</strong> today.</p>",
    );
    expect(resolved.content[1]!.props.text).toBe(
      '<p><a href="/blog/">More The Shining</a></p>',
    );
  });

  it("keeps a Content field's token a text substitution even with no surrounding tags", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          { type: "Text", props: { text: "{{ post.cover }}" } },
          { type: "Text", props: { text: "{{ post.summary }}" } },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.text).toBe("/media/the-shining.jpg");
    expect(resolved.content[1]!.props.text).toBe("Tom &amp; Jerry");
  });

  it("resolves tokens inside the Newsletter content field's HTML text nodes", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Newsletter",
            props: {
              content:
                '<p>Join {{ settings.siteName }} at <a href="/privacy/">privacy</a>.</p>',
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.content).toBe(
      '<p>Join Pictures Writers at <a href="/privacy/">privacy</a>.</p>',
    );
  });

  it("interpolates a plain prop as text even when it contains markup-looking characters", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Button",
            props: {
              label: "Use <b>{{ post.summary }}</b> here",
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.label).toBe(
      "Use <b>Tom & Jerry</b> here",
    );
  });

  it("escapes a Content-field substitution with the escaper fixed for that source", () => {
    const customEscaper = (text: string) => text.replace(/&/g, "and");
    const customSources: DynamicSources = {
      "post.summary": dynamicTextSource("Tom & Jerry", customEscaper),
    };

    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Text",
            props: {
              text: "<p>{{ post.summary }}</p>",
              label: "{{ post.summary }}",
            },
          },
        ],
      },
      customSources,
    );

    expect(resolved.content[0]!.props.text).toBe("<p>Tom and Jerry</p>");
    expect(resolved.content[0]!.props.label).toBe("Tom & Jerry");
  });

  it("keeps a static Smart link's target whole-value while resolving its label", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Button",
            props: {
              external: {
                type: "external",
                url: "https://example.com/{{ post.title }}",
                label: "Read {{ post.title }}",
              },
              page: {
                type: "page",
                pageId: "{{ post.title }}",
                label: "{{ post.title }}",
              },
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.external).toEqual({
      type: "external",
      url: "https://example.com/{{ post.title }}",
      label: "Read The Shining",
    });
    expect(resolved.content[0]!.props.page).toEqual({
      type: "page",
      pageId: "{{ post.title }}",
      label: "The Shining",
    });
  });

  it("resolves an exact single token to the source's typed value", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          { props: { cover: "{{ post.cover }}", title: "{{ post.title }}" } },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.cover).toEqual({
      src: "/media/the-shining.jpg",
      alt: "The Shining cover",
    });
    expect(resolved.content[0]!.props.title).toBe("The Shining");
  });

  it("resolves a mixed string to text, including a token with surrounding whitespace", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              padded: " {{ post.cover }} ",
              mixed: "Cover: {{ post.cover }} for {{ post.title }}",
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.padded).toBe(
      " /media/the-shining.jpg ",
    );
    expect(resolved.content[0]!.props.mixed).toBe(
      "Cover: /media/the-shining.jpg for The Shining",
    );
  });

  it("resolves a whole-value image union to the source's typed image", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Image",
            props: {
              image: { kind: "dynamic", sourceKey: "post.cover" },
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.image).toEqual({
      src: "/media/the-shining.jpg",
      alt: "The Shining cover",
    });

    expect(resolved.content[0]!.props.image).not.toHaveProperty("kind");
  });

  it("resolves a whole-value link union and tokens in its label", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Button",
            props: {
              button: {
                link: {
                  type: "dynamic",
                  sourceKey: "post.url",
                  label: "Read {{ post.title }}",
                  openInNewTab: true,
                },
              },
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.button.link).toEqual({
      label: "Read The Shining",
      href: "/the-shining/",
      openInNewTab: true,
    });
  });

  it("leaves unrecognized tokens as the literal text they are", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              mistyped: "{{ post.tittle }}",
              otherContext: "{{ product.title }}",
              indexing: "{{ post.authors[0] }}",
              filter: "{{ post.title | upper }}",
              misnested: "{{ post.title",
              exactUnknown: "{{ post.tittle }}",
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props).toEqual({
      mistyped: "{{ post.tittle }}",
      otherContext: "{{ product.title }}",
      indexing: "{{ post.authors[0] }}",
      filter: "{{ post.title | upper }}",
      misnested: "{{ post.title",
      exactUnknown: "{{ post.tittle }}",
    });
  });

  it("renders reserved backslash tokens literally", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              plain: "\\{{ post.title }}",
              mixed: "Before \\{{ post.title }} after",
            },
          },
          {
            type: "Text",
            props: { text: "<p>\\{{ post.title }}</p>" },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.plain).toBe("\\{{ post.title }}");
    expect(resolved.content[0]!.props.mixed).toBe(
      "Before \\{{ post.title }} after",
    );
    expect(resolved.content[1]!.props.text).toBe(
      "<p>\\{{ post.title }}</p>",
    );
  });

  it("renders a recognized source resolving to nothing as empty text", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              exact: "{{ post.nothing }}",
              mixed: "By {{ post.nothing }}.",
            },
          },
          {
            type: "Text",
            props: { text: "<p>[{{ post.nothing }}]</p>" },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.exact).toBe("");
    expect(resolved.content[0]!.props.mixed).toBe("By .");
    expect(resolved.content[1]!.props.text).toBe("<p>[]</p>");
  });

  it("does not re-resolve token syntax contained in an entity value", () => {
    const tokenBearingSources: DynamicSources = {
      ...sources,
      "post.title": dynamicTextSource("{{ settings.siteName }}"),
    };

    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              plain: "Hi {{ post.title }}",
              exact: "{{ post.title }}",
            },
          },
          {
            type: "Text",
            props: { text: "<p>{{ post.title }}</p>" },
          },
        ],
      },
      tokenBearingSources,
    );

    expect(resolved.content[0]!.props.plain).toBe("Hi {{ settings.siteName }}");
    expect(resolved.content[0]!.props.exact).toBe("{{ settings.siteName }}");
    expect(resolved.content[1]!.props.text).toBe(
      "<p>{{ settings.siteName }}</p>",
    );
  });

  it("applies the registry's localized date and formatted price formatters", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              date: "Published {{ post.publishedAt }}",
              price: "Price: {{ product.price }}",
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.date).toBe(
      `Published ${formatDate({ date: PUBLISHED_AT })}`,
    );
    expect(resolved.content[0]!.props.price).toBe(
      `Price: ${formatPrice(19.9)}`,
    );
    expect(resolved.content[0]!.props.date).not.toContain("2026-12-12");
  });

  it("accepts dotted and hyphenated source keys from the closed grammar", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              social: "{{ settings.social.youtube }}",
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.social).toBe(
      "https://www.youtube.com/@pictureswriters",
    );
  });

  it("treats a missing or mismatched whole-value source as the consuming block's empty state", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              missingImage: { kind: "dynamic", sourceKey: "post.missing" },
              wrongCategory: { kind: "dynamic", sourceKey: "post.url" },
              missingLink: {
                type: "dynamic",
                sourceKey: "post.missing",
                label: "Read more",
              },
              wrongLinkCategory: {
                type: "dynamic",
                sourceKey: "post.cover",
                label: "Read more",
              },
            },
          },
        ],
      },
      sources,
    );

    expect(resolved.content[0]!.props.missingImage).toBeUndefined();
    expect(resolved.content[0]!.props.wrongCategory).toBeUndefined();
    expect(resolved.content[0]!.props.missingLink).toEqual({
      label: "Read more",
      href: undefined,
      openInNewTab: undefined,
    });
    expect(resolved.content[0]!.props.wrongLinkCategory).toEqual({
      label: "Read more",
      href: undefined,
      openInNewTab: undefined,
    });
  });
});
