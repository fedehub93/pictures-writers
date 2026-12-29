// @vitest-environment happy-dom
import type { ComponentConfig, PuckContext } from "@puckeditor/core";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { buildSettingsDynamicSources } from "@/shared/lib/dynamic-settings-sources";
import { resolveDynamicValuesInPuckData } from "@/shared/lib/resolve-dynamic-values";

import {
  buildPostCategoryArchiveSources,
  buildPostDetailSources,
  buildProductCategoryArchiveSources,
  buildProductDetailSources,
} from "@/modules/templates/lib/template-sources";

import { templateEditorConfig } from "../template/editor-config";
import { withTemplateDynamicPreview } from "../template/preview";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

function sources() {
  return buildPostDetailSources({
    slug: "the-shining",
    title: `The Shining <script>alert(1)</script>`,
    description: null,
    publishedAt: new Date("2026-12-12T10:00:00Z"),
    authors: [],
    categories: [],
    tags: [],
    imageCover: { url: "/media/the-shining.jpg", altText: "Cover" },
  });
}

function captureComponent() {
  let received: Record<string, unknown> | null = null;

  const component = {
    render: (props: Record<string, unknown>) => {
      received = props;
      return null;
    },
  } as unknown as ComponentConfig<Record<string, unknown>>;

  const render = withTemplateDynamicPreview(component).render as unknown as (
    props: Record<string, unknown>,
  ) => ReactNode;

  return {
    render: (props: Record<string, unknown>) => {
      const result = render(props);
      if (isValidElement(result)) {
        renderToStaticMarkup(result);
      }
    },
    received: () => received,
  };
}

describe("template canvas preview", () => {
  it("resolves tokens and whole-value unions through the shared pure resolver", () => {
    const probe = captureComponent();
    const metadata = { template: { sources: sources() } };

    probe.render({
      id: "probe",
      text: "<p>Read {{ post.title }}</p>",
      label: "By {{ post.title }}",
      image: { kind: "dynamic", sourceKey: "post.cover" },
      link: {
        type: "dynamic",
        sourceKey: "post.url",
        label: "Open {{ post.url }}",
        openInNewTab: true,
      },
      puck: { ...PUCK, metadata },
    });

    const resolved = probe.received()!;
    const title = `The Shining <script>alert(1)</script>`;
    expect(resolved.label).toBe(`By ${title}`);
    expect(resolved.text).toBe(
      "<p>Read The Shining &lt;script&gt;alert(1)&lt;/script&gt;</p>",
    );
    expect(resolved.image).toEqual({
      src: "/media/the-shining.jpg",
      alt: "Cover",
    });
    expect(resolved.link).toEqual({
      label: "Open /the-shining/",
      href: "/the-shining/",
      openInNewTab: true,
    });
  });

  it("leaves unrecognized tokens literal and missing sources at the block's empty state", () => {
    const probe = captureComponent();

    probe.render({
      id: "probe",
      label: "Hello {{ post.unknown }}",
      image: { kind: "dynamic", sourceKey: "post.missing" },
      puck: {
        ...PUCK,
        metadata: { template: { sources: sources() } },
      },
    });

    const resolved = probe.received()!;
    expect(resolved.label).toBe("Hello {{ post.unknown }}");
    expect(resolved.image).toBeUndefined();
  });

  it("resolves every source in the inventory through the canvas preview", () => {
    const productBase = {
      slug: "item",
      title: "Product",
      price: 10,
      discountedPrice: null,
      acquisitionMode: "FREE",
      category: { title: "Category", slug: "category" },
      imageCover: { url: "/media/cover.jpg", altText: "Cover" },
      gallery: [],
    };
    const maps = [
      buildPostDetailSources({
        slug: "post",
        title: "Post",
        description: "Description",
        publishedAt: new Date("2026-12-12T10:00:00Z"),
        authors: [{ user: { firstName: "Ada", lastName: "Lovelace" } }],
        categories: [{ category: { title: "Craft" } }],
        tags: [{ title: "Noir" }],
        imageCover: { url: "/media/cover.jpg", altText: "Cover" },
      }),
      ...(["EBOOK", "WEBINAR", "SERVICE", "AFFILIATE"] as const).map((type) =>
        buildProductDetailSources({
          ...productBase,
          type,
          metadata: {
            type,
            edition: "Edition",
            publishedAt: new Date("2025-01-01T00:00:00Z"),
            author: { firstName: "Ada", lastName: "Lovelace" },
            formats: [{ type: "pdf" }],
            platform: "Zoom",
            seats: 20,
            lessons: [{ title: "Lesson", date: "2026-01-01" }],
            isOpen: true,
            serviceType: "Service",
            target: "Target",
            competitorPrice: 99,
            features: [{ title: "Feature" }],
            url: "https://affiliate.example",
          },
        }),
      ),
      buildPostCategoryArchiveSources({
        title: "Blog category",
        description: "Description",
        slug: "blog-category",
      }),
      buildProductCategoryArchiveSources({
        title: "Shop category",
        description: "Description",
        slug: "shop-category",
      }),
      buildSettingsDynamicSources({
        siteName: "Site",
        siteUrl: "https://site.example",
        logoUrl: "https://cdn.example/logo.png",
        contactEmail: "hello@site.example",
        organizationName: "Org",
        organizationFounder: "Founder",
        organizationFoundingDate: "2020",
        organizationAddress: "Address",
        socials: [{ key: "YOUTUBE", url: "https://youtube.com/@site" }],
      }),
    ];

    for (const sources of maps) {
      for (const [key, source] of Object.entries(sources)) {
        const probe = captureComponent();
        probe.render({
          id: "probe",
          label: `{{ ${key} }}`,
          puck: {
            ...PUCK,
            metadata: { template: { sources } },
          },
        });

        expect(probe.received()?.label, key).toEqual(source.value ?? "");
      }
    }
  });

  it("resolves the same props as the public hydrate pass for the same block", () => {
    const map = sources();
    const props = {
      text: "<p>Read {{ post.title }}</p>",
      label: "By {{ post.title }}",
      image: { kind: "dynamic", sourceKey: "post.cover" },
      link: {
        type: "dynamic",
        sourceKey: "post.url",
        label: "Open {{ post.url }}",
      },
    };

    const publicProps = resolveDynamicValuesInPuckData(
      { content: [{ props }] },
      map,
    ).content[0]!.props as Record<string, unknown>;

    const probe = captureComponent();
    probe.render({
      id: "probe",
      ...props,
      puck: { ...PUCK, metadata: { template: { sources: map } } },
    });
    const canvasProps = probe.received()!;

    expect(canvasProps.text).toEqual(publicProps.text);
    expect(canvasProps.label).toEqual(publicProps.label);
    expect(canvasProps.image).toEqual(publicProps.image);
    expect(canvasProps.link).toEqual(publicProps.link);
  });

  it("passes Puck's transformed rich-text nodes and slot renderers through untouched", () => {
    const probe = captureComponent();
    const transformedRichText = (
      <span data-inline-editor="">raw field</span>
    );
    const slotRenderer = () => null;

    probe.render({
      id: "probe",
      text: transformedRichText,
      items: slotRenderer,
      label: "By {{ post.title }}",
      puck: {
        ...PUCK,
        metadata: { template: { sources: sources() } },
      },
    });

    const resolved = probe.received()!;
    expect(resolved.text).toBe(transformedRichText);
    expect(resolved.items).toBe(slotRenderer);
    expect(resolved.label).toBe(
      `By The Shining <script>alert(1)</script>`,
    );
  });

  it("resolves tokens in the real template editor Text block", () => {
    const TextRender = templateEditorConfig.components.Text
      .render as unknown as (props: Record<string, unknown>) => ReactNode;

    const markup = renderToStaticMarkup(
      TextRender({
        id: "text",
        text: "<p>Read {{ post.title }}</p>",
        puck: {
          ...PUCK,
          metadata: { template: { sources: sources() } },
        },
      }) as ReactElement,
    );

    expect(markup).toContain("Read The Shining");
    expect(markup).not.toContain("{{ post.title }}");
  });
});
