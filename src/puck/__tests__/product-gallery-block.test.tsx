// @vitest-environment happy-dom
import type { Metadata, PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Gallery } from "@/types";

import { editorComponentConfigs } from "../config";
import { renderProductGalleryBlock } from "../blocks/ProductGallery/render";
import { templateEditorConfig } from "../template/editor-config";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

const GALLERY: Gallery[] = [
  {
    sort: 2,
    media: { id: "media-2", url: "/media/second.jpg", altText: "Gallery second" },
  },
  {
    sort: 1,
    media: { id: "media-1", url: "/media/first.jpg", altText: "Gallery first" },
  },
];

function publicMarkup(gallery: Gallery[]) {
  return renderToStaticMarkup(
    <>
      {renderProductGalleryBlock({
        gallery,
        editing: false,
      })}
    </>,
  );
}

function editorMarkup(gallery: Gallery[] | undefined, metadata?: Metadata) {
  const component =
    templateEditorConfig.components.ProductGallery ??
    editorComponentConfigs.ProductGallery;
  const render = component.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      id: "gallery",
      puck: {
        ...PUCK,
        metadata:
          metadata ?? (gallery ? { template: { gallery } } : {}),
      },
    }),
  );
}

describe("ProductGallery block", () => {
  it("renders the full gallery in editorial sort order", () => {
    const markup = publicMarkup(GALLERY);

    expect(markup).toContain('alt="Gallery first"');
    expect(markup).toContain('alt="Gallery second"');
    expect(markup.indexOf('alt="Gallery first"')).toBeLessThan(
      markup.indexOf('alt="Gallery second"'),
    );
  });

  it("renders nothing publicly when the product has no gallery", () => {
    expect(publicMarkup([])).toBe("");
  });

  it("keeps an empty gallery selectable in the canvas", () => {
    const canvas = editorMarkup(undefined);

    expect(canvas).toContain("Product gallery");
  });

  it("previews the sample product gallery from template metadata in the canvas", () => {
    const canvas = editorMarkup(GALLERY);

    expect(canvas).toContain('alt="Gallery first"');
    expect(canvas).toContain('alt="Gallery second"');
  });
});
