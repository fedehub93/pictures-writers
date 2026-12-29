import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  dynamicImageSource,
  dynamicTextSource,
  dynamicUrlSource,
  type DynamicSourceValue,
  type DynamicSources,
} from "@/modules/templates/lib/dynamic-sources";
import { resolveDynamicValuesInPuckData } from "@/modules/templates/lib/resolve-dynamic-values";

const MARKUP = '<img src=x onerror="alert(1)"><script>alert(2)</script>';

const hostileSources: DynamicSources = {
  "post.title": dynamicTextSource(MARKUP),
  "post.summary": dynamicTextSource("Tom & Jerry's <b>bold</b> \"quoted\""),
  "post.url": dynamicUrlSource("/safe/"),
  "post.cover": dynamicImageSource({ src: "/media/cover.jpg", alt: "Cover" }),
  "evil.image": dynamicImageSource({ src: "javascript:alert(1)", alt: "x" }),
  "evil.dataImage": dynamicImageSource({
    src: "data:text/html,<script>alert(1)</script>",
  }),
  "evil.protocolRelative": dynamicImageSource({ src: "//evil.example/x.png" }),
  "evil.backslash": dynamicImageSource({ src: "\\\\evil.example\\x.png" }),
  "evil.control": dynamicImageSource({ src: "\u0001javascript:alert(1)" }),
  "evil.url": dynamicUrlSource("javascript:alert(1)"),
  "evil.dataUrl": dynamicUrlSource("data:text/html,<script>alert(1)</script>"),
  "evil.vbscript": dynamicUrlSource("vbscript:msgbox(1)"),
  "evil.protocolRelativeUrl": dynamicUrlSource("//evil.example/"),
  "evil.controlUrl": dynamicUrlSource("\u0001javascript:alert(1)"),
};

describe("resolveDynamicValuesInPuckData with hostile inputs", () => {
  it("keeps entity markup inert in a plain string prop (React escapes it at render)", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [{ props: { label: "Read {{ post.title }}" } }],
      },
      hostileSources,
    );

    const label = resolved.content[0]!.props.label;
    expect(typeof label).toBe("string");

    const markup = renderToStaticMarkup(createElement("span", null, label));
    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("<script");
    expect(markup).toContain("&lt;img");
    expect(markup).toContain("&lt;script");
  });

  it("escapes entity markup substituted into Content-field HTML text nodes", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Text",
            props: {
              text: "<p>Read {{ post.title }}</p>",
            },
          },
          {
            type: "Text",
            props: {
              text: "<p>{{ post.summary }}</p>",
            },
          },
        ],
      },
      hostileSources,
    );

    expect(resolved.content[0]!.props.text).toBe(
      "<p>Read &lt;img src=x onerror=&quot;alert(1)&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;</p>",
    );
    expect(resolved.content[1]!.props.text).toBe(
      "<p>Tom &amp; Jerry&#39;s &lt;b&gt;bold&lt;/b&gt; &quot;quoted&quot;</p>",
    );
    expect(resolved.content[0]!.props.text).not.toContain("<script");
    expect(resolved.content[1]!.props.text).not.toContain("<b>");
  });

  it("never interpolates a token placed inside an HTML attribute", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              text: '<p><a href="{{ post.url }}">Read {{ post.title }}</a></p>',
            },
          },
        ],
      },
      hostileSources,
    );

    const html = resolved.content[0]!.props.text;
    expect(html).toContain('href="{{ post.url }}"');
    expect(html).not.toContain('href="/safe/"');
    expect(html).toContain("Read &lt;img");
  });

  it("rejects unsafe image source URLs and drops extraneous union fields", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              js: { kind: "dynamic", sourceKey: "evil.image" },
              data: { kind: "dynamic", sourceKey: "evil.dataImage" },
              protocolRelative: {
                kind: "dynamic",
                sourceKey: "evil.protocolRelative",
              },
              backslash: { kind: "dynamic", sourceKey: "evil.backslash" },
              control: { kind: "dynamic", sourceKey: "evil.control" },
              extras: {
                kind: "dynamic",
                sourceKey: "post.cover",
                src: "javascript:alert(1)",
                dangerouslySetInnerHTML: { __html: "<script>alert(1)</script>" },
              },
              exactJsToken: "{{ evil.image }}",
              mixedJsToken: "x {{ evil.image }} y",
            },
          },
          {
            type: "Text",
            props: {
              text: "<p>{{ evil.image }}</p>",
            },
          },
        ],
      },
      hostileSources,
    );

    const props = resolved.content[0]!.props;
    expect(props.js).toBeUndefined();
    expect(props.data).toBeUndefined();
    expect(props.protocolRelative).toBeUndefined();
    expect(props.backslash).toBeUndefined();
    expect(props.control).toBeUndefined();
    expect(props.extras).toEqual({ src: "/media/cover.jpg", alt: "Cover" });
    expect(props.extras).not.toHaveProperty("dangerouslySetInnerHTML");
    expect(props.exactJsToken).toBe("");
    expect(props.mixedJsToken).toBe("x  y");
    expect(resolved.content[1]!.props.text).toBe("<p></p>");
  });

  it("rejects unsafe link target URLs while preserving the label as plain text", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            type: "Button",
            props: {
              js: {
                type: "dynamic",
                sourceKey: "evil.url",
                label: "Read {{ post.title }}",
              },
              data: { type: "dynamic", sourceKey: "evil.dataUrl" },
              vbscript: { type: "dynamic", sourceKey: "evil.vbscript" },
              protocolRelative: {
                type: "dynamic",
                sourceKey: "evil.protocolRelativeUrl",
              },
              control: { type: "dynamic", sourceKey: "evil.controlUrl" },
              extras: {
                type: "dynamic",
                sourceKey: "post.url",
                label: "Safe",
                href: "javascript:alert(1)",
                onclick: "alert(1)",
                openInNewTab: true,
              },
            },
          },
        ],
      },
      hostileSources,
    );

    const props = resolved.content[0]!.props;

    expect(props.js).toEqual({
      label: `Read ${MARKUP}`,
      href: undefined,
      openInNewTab: undefined,
    });
    // A label is plain text, not Content HTML, so its markup is not escaped
    // by the resolver and reaches React as text.
    expect(props.js.label).toBe(`Read ${MARKUP}`);

    for (const rejected of [
      props.data,
      props.vbscript,
      props.protocolRelative,
      props.control,
    ]) {
      expect(rejected).toEqual({
        label: undefined,
        href: undefined,
        openInNewTab: undefined,
      });
    }
    expect(props.extras).toEqual({
      label: "Safe",
      href: "/safe/",
      openInNewTab: true,
    });
    expect(props.extras).not.toHaveProperty("onclick");
    expect(props.extras).not.toHaveProperty("href", "javascript:alert(1)");
  });

  it("does not resolve inherited or prototype source keys", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              proto: "{{ __proto__ }}",
              constructor: "{{ constructor }}",
              toString: "{{ toString }}",
            },
          },
        ],
      },
      hostileSources,
    );

    expect(resolved.content[0]!.props).toEqual({
      proto: "{{ __proto__ }}",
      constructor: "{{ constructor }}",
      toString: "{{ toString }}",
    });
  });

  it("treats malformed sources-map entries as unrecognized tokens", () => {
    const malformedSources: DynamicSources = {
      "bad.image": {
        category: "image",
        value: { src: 42 },
      } as unknown as DynamicSourceValue,
      "bad.text": {
        category: "text",
        value: { toString: () => "boom" },
      } as unknown as DynamicSourceValue,
      "bad.category": {
        category: "html",
        value: "<script>alert(1)</script>",
      } as unknown as DynamicSourceValue,
    };

    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              label:
                "{{ bad.image }} {{ bad.text }} {{ bad.category }} {{ post.title }}",
              ref: { kind: "dynamic", sourceKey: "bad.image" },
              link: { type: "dynamic", sourceKey: "bad.category", label: "x" },
            },
          },
        ],
      },
      malformedSources,
    );

    expect(resolved.content[0]!.props.label).toBe(
      "{{ bad.image }} {{ bad.text }} {{ bad.category }} {{ post.title }}",
    );
    expect(resolved.content[0]!.props.ref).toBeUndefined();
    expect(resolved.content[0]!.props.link).toEqual({
      label: "x",
      href: undefined,
      openInNewTab: undefined,
    });
  });

  it("hand-typed tokens in authored text stay literal outside the closed grammar", () => {
    const resolved = resolveDynamicValuesInPuckData(
      {
        content: [
          {
            props: {
              plain:
                "{{ secrets.token }} {{ post.__proto__.polluted }} {{ 1 + 1 }} {{ \"x\" }} {{ post.title",
            },
          },
          {
            type: "Text",
            props: {
              text: "<p>{{ secrets.token }} {{ post.authors[0] }}</p>",
            },
          },
        ],
      },
      hostileSources,
    );

    expect(resolved.content[0]!.props.plain).toBe(
      '{{ secrets.token }} {{ post.__proto__.polluted }} {{ 1 + 1 }} {{ "x" }} {{ post.title',
    );
    expect(resolved.content[1]!.props.text).toBe(
      "<p>{{ secrets.token }} {{ post.authors[0] }}</p>",
    );
  });
});
