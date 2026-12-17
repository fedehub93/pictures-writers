// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/image", async () => {
  const React = await import("react");
  const { getImgProps } = await import("next/dist/shared/lib/get-img-props");
  const { default: mediaImageLoader } = await import(
    "@/modules/media/lib/image-loader"
  );
  const { MEDIA_DEVICE_SIZES, MEDIA_IMAGE_QUALITIES, MEDIA_IMAGE_SIZES } =
    await import("@/modules/media/lib/image-ladder.mjs");

  const deviceSizes = [...MEDIA_DEVICE_SIZES].sort((a, b) => a - b);
  const imageSizes = [...MEDIA_IMAGE_SIZES];
  const config = {
    deviceSizes,
    imageSizes,
    allSizes: [...deviceSizes, ...imageSizes].sort((a, b) => a - b),
    qualities: [...MEDIA_IMAGE_QUALITIES].sort((a, b) => a - b),
    path: "/_next/image",
    loader: "custom",
    unoptimized: false,
    dangerouslyAllowSVG: false,
    localPatterns: undefined,
    remotePatterns: [],
    domains: [],
    output: undefined,
  };

  return {
    default: function MockNextImage(props: Record<string, unknown>) {
      const { props: imgProps } = getImgProps(props as never, {
        defaultLoader: mediaImageLoader,
        imgConf: config as never,
      });

      return React.createElement("img", imgProps);
    },
  };
});

import {
  MEDIA_RENDITION_WIDTHS,
} from "@/modules/media/lib/image-ladder.mjs";
import { buildMediaDeliveryUrl } from "@/modules/media/lib/manifest";

import { renderImageBlock } from "../blocks/Image/render";
import { mimicPuckSelection } from "./helpers/puck-selection";

const PICKED_SRC = buildMediaDeliveryUrl("/media/default/picked/1/original", {
  revision: 1,
  archived: false,
  renditions: MEDIA_RENDITION_WIDTHS.flatMap((width) => [
    {
      width,
      format: "avif" as const,
      url: `/media/default/picked/1/${width}.avif`,
    },
    {
      width,
      format: "webp" as const,
      url: `/media/default/picked/1/${width}.webp`,
    },
  ]),
});

function renderImage(props: Record<string, unknown>) {
  return renderToStaticMarkup(
    renderImageBlock({
      ...props,
      puck: {
        renderDropZone: () => null,
        metadata: {},
        isEditing: false,
        dragRef: null,
      },
    } as never),
  );
}

function renderImageIntoContainer(props: Record<string, unknown>) {
  const host = document.createElement("div");
  host.innerHTML = renderImage(props);
  return host;
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
});

async function mountImage(
  editing: boolean,
  image: Record<string, unknown>,
  styles?: Record<string, unknown>,
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root!.render(
      renderImageBlock({
        image,
        styles,
        puck: {
          renderDropZone: () => null,
          metadata: {},
          isEditing: editing,
          dragRef: () => undefined,
        },
      } as never),
    );
  });

  return container;
}

function click(element: Element) {
  const event = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
  });

  act(() => {
    element.dispatchEvent(event);
  });

  return event;
}

describe("Image block responsive rendering", () => {
  it("renders a dimensioned Media through next/image with renditions, sizes and eager priority", () => {
    const host = renderImageIntoContainer({
      image: {
        src: PICKED_SRC,
        alt: "Mountain lake",
        width: 1600,
        height: 900,
        loading: "eager",
        objectFit: "contain",
      },
      styles: {
        base: {
          size: {
            desktop: { width: "50%" },
            tablet: { width: "80%" },
          },
        },
      },
    });

    const root = host.querySelector(".puck-block-root") as HTMLElement;
    const img = root.querySelector("img")!;

    expect(root.tagName).toBe("DIV");
    expect(root.children).toHaveLength(1);
    expect(img).not.toBeNull();
    expect(img.getAttribute("width")).toBe("1600");
    expect(img.getAttribute("height")).toBe("900");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(img.getAttribute("sizes")).toBe(
      "(min-width: 1024px) 50vw, 80vw",
    );
    expect(img.getAttribute("src")).toBe(
      "/media/default/picked/1/1920.avif",
    );
    expect(img.getAttribute("srcset")).toContain(
      "/media/default/picked/1/256.avif 256w",
    );
    expect(img.getAttribute("srcset")).toContain(
      "/media/default/picked/1/1920.avif 1920w",
    );
    expect(img.getAttribute("srcset")).not.toContain(".webp");
    expect(img.className).toContain("puck-deco");
    expect(img.style.objectFit).toBe("contain");
  });

  it("defaults to lazy loading without fetch priority and shows the blur placeholder when present", () => {
    const host = renderImageIntoContainer({
      image: {
        src: PICKED_SRC,
        alt: "Mountain lake",
        width: 1600,
        height: 900,
        blurDataURL: "data:image/webp;base64,abc",
      },
    });

    const img = host.querySelector("img")!;

    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.hasAttribute("fetchpriority")).toBe(false);
    expect(img.getAttribute("sizes")).toBe("100vw");
    expect(img.getAttribute("style")).toContain(
      "background-image:url(\"data:image/svg+xml",
    );
    expect(img.getAttribute("style")).toContain(
      "href='data:image/webp;base64,abc'",
    );
  });

  it("omits the blur placeholder when no blurDataURL is stored", () => {
    const host = renderImageIntoContainer({
      image: {
        src: PICKED_SRC,
        alt: "Mountain lake",
        width: 1600,
        height: 900,
      },
    });

    const img = host.querySelector("img")!;

    expect(img.style.backgroundImage).toBe("");
    expect(img.getAttribute("style")).not.toContain("background-image");
  });

  it.each([
    ["an external URL", { src: "https://example.com/cat.png", alt: "Cat" }],
    [
      "a Media without stored dimensions",
      { src: PICKED_SRC, alt: "Mountain lake" },
    ],
  ])(
    "keeps the plain img markup for %s",
    (_label, image) => {
      const host = renderImageIntoContainer({
        image: {
          ...image,
          alt: "Cat",
          loading: "eager",
          objectFit: "fill",
        },
        styles: {
          base: {
            size: { desktop: { width: "300px" } },
            decoration: {
              desktop: {
                backgroundColor: "#eeeeee",
                borderTopLeftRadius: "12px",
              },
            },
          },
        },
      });

      const blockRoot = host.querySelector(".puck-block-root") as HTMLElement;
      const img = blockRoot.querySelector("img")!;

      expect(blockRoot.tagName).toBe("DIV");
      expect(blockRoot.children).toHaveLength(1);
      expect(img.className).toBe("puck-deco block h-full w-full");
      expect(img.getAttribute("src")).toBe(image.src);
      expect(img.getAttribute("alt")).toBe("Cat");
      expect(img.getAttribute("loading")).toBe("eager");
      expect(img.hasAttribute("fetchpriority")).toBe(false);
      expect(img.hasAttribute("srcset")).toBe(false);
      expect(img.hasAttribute("sizes")).toBe(false);
      expect(img.hasAttribute("width")).toBe(false);
      expect(img.hasAttribute("height")).toBe(false);
      expect(img.hasAttribute("data-nimg")).toBe(false);

      expect(img.style.objectFit).toBe("fill");
      expect(img.getAttribute("style")).toContain("--bgc-d:#eeeeee");
      expect(img.getAttribute("style")).toContain("--rtl-d:12px");
      expect(blockRoot.getAttribute("style")).toContain("--w-d:300px");
      expect(blockRoot.getAttribute("style")).not.toContain("--bgc-d");
      expect(blockRoot.getAttribute("style")).not.toContain("--rtl-d");
    },
  );

  it("keeps the existing size, spacing, decoration and animation placement on the responsive path", () => {
    const host = renderImageIntoContainer({
      image: {
        src: PICKED_SRC,
        alt: "Mountain lake",
        width: 1600,
        height: 900,
        href: "/blog/",
      },
      styles: {
        base: {
          layout: {
            cssId: "hero-photo",
            desktop: { display: "flex" },
          },
          size: {
            desktop: { width: "50%" },
            tablet: { width: "80%" },
          },
          spacing: { desktop: { paddingTop: "12px" } },
          decoration: {
            desktop: {
              backgroundColor: "#eeeeee",
              borderTopLeftRadius: "12px",
            },
          },
        },
      },
      animation: { preset: "pulse" },
    });

    const blockRoot = host.querySelector(".puck-block-root") as HTMLElement;
    const img = blockRoot.querySelector("img")!;

    expect(blockRoot.tagName).toBe("A");
    expect(blockRoot.id).toBe("hero-photo");
    expect(blockRoot.getAttribute("href")).toBe("/blog/");
    expect(blockRoot.children).toHaveLength(1);
    expect(img.parentElement).toBe(blockRoot);
    expect(blockRoot.className).toContain("puck-dim");
    expect(blockRoot.className).toContain("puck-anim-pulse");
    expect(blockRoot.getAttribute("style")).toContain("--disp-d:flex");
    expect(blockRoot.getAttribute("style")).toContain("--w-d:50%");
    expect(blockRoot.getAttribute("style")).toContain("--w-t:80%");
    expect(blockRoot.getAttribute("style")).toContain("--pt-d:12px");
    expect(blockRoot.getAttribute("style")).not.toContain("--bgc-d");
    expect(blockRoot.getAttribute("style")).not.toContain("--rtl-d");
    expect(img.getAttribute("style")).toContain("--bgc-d:#eeeeee");
    expect(img.getAttribute("style")).toContain("--rtl-d:12px");
    expect(img.getAttribute("sizes")).toBe(
      "(min-width: 1024px) 50vw, 80vw",
    );
  });

  it("cancels a responsive image link in the canvas but leaves the published link navigating", async () => {
    const image = {
      src: PICKED_SRC,
      alt: "Mountain lake",
      width: 1600,
      height: 900,
      href: "https://example.com/",
    };

    const editing = await mountImage(true, image);
    const editingAnchor = editing.querySelector("a")!;
    mimicPuckSelection(editingAnchor);
    expect(click(editingAnchor).defaultPrevented).toBe(true);
    expect(editingAnchor.querySelector("img")).not.toBeNull();

    const published = await mountImage(false, image);
    const publishedAnchor = published.querySelector("a")!;
    expect(click(publishedAnchor).defaultPrevented).toBe(false);
    expect(publishedAnchor.querySelector("img")).not.toBeNull();
  });

  it("emits the same markup in the canvas and on the published page", () => {
    const props = {
      image: {
        src: PICKED_SRC,
        alt: "Mountain lake",
        width: 1600,
        height: 900,
        href: "/blog/",
        loading: "eager",
        objectFit: "cover",
        blurDataURL: "data:image/webp;base64,abc",
      },
      styles: {
        base: {
          size: { desktop: { width: "50%" } },
          decoration: { desktop: { backgroundColor: "#eeeeee" } },
        },
      },
    };

    const editing = renderToStaticMarkup(
      renderImageBlock({
        ...props,
        puck: {
          renderDropZone: () => null,
          metadata: {},
          isEditing: true,
          dragRef: () => undefined,
        },
      } as never),
    );
    const published = renderToStaticMarkup(
      renderImageBlock({
        ...props,
        puck: {
          renderDropZone: () => null,
          metadata: {},
          isEditing: false,
          dragRef: null,
        },
      } as never),
    );

    expect(editing).toBe(published);
  });
});
