// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The Icon block's real glyph loads lazily, so a plain `svg` keeps the
 * assertion on the single element the block owns.
 */
vi.mock("@/puck/blocks/Icon/ui/icon-glyph", () => ({
  IconGlyph: ({
    name: _name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

import { renderIconBlock } from "../blocks/Icon/render";
import type { AnimationValue } from "../utils/animation";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

function render(
  animation: AnimationValue | unknown,
  puck: PuckContext = PUCK,
) {
  return renderToStaticMarkup(
    renderIconBlock({
      id: "icon",
      icon: { name: "chevron-down-circle" },
      styles: {
        base: {
          layout: { desktop: { display: "block" }, cssId: "reviews-chevron" },
          spacing: { desktop: { marginTop: "8px" } },
          typography: { desktop: { color: "var(--primary)" } },
        },
      },
      animation: animation as AnimationValue | undefined,
      puck,
    }),
  );
}

function rootOf(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement | null;
}

describe("the Icon block's animation class", () => {
  it("renders the pre-animation Icon markup byte-for-byte when no animation is stored", () => {
    const html = renderToStaticMarkup(
      renderIconBlock({
        id: "icon",
        icon: { name: "star" },
        puck: PUCK,
      }),
    );

    expect(html).toBe('<svg class="puck-dim puck-typo puck-block-root"></svg>');
  });

  it("forwards the authored stroke width to the svg root and leaves it unset by default", () => {
    const authored = renderToStaticMarkup(
      renderIconBlock({
        id: "icon",
        icon: { name: "star", strokeWidth: 1.5 },
        puck: PUCK,
      }),
    );
    expect(authored).toContain('stroke-width="1.5"');

    const clamped = renderToStaticMarkup(
      renderIconBlock({
        id: "icon",
        icon: { name: "star", strokeWidth: 8 },
        puck: PUCK,
      }),
    );
    expect(clamped).toContain('stroke-width="4"');

    const fallback = renderToStaticMarkup(
      renderIconBlock({
        id: "icon",
        icon: { name: "star" },
        puck: PUCK,
      }),
    );
    expect(fallback).toBe(
      '<svg class="puck-dim puck-typo puck-block-root"></svg>',
    );
  });

  it("emits no animation class when no animation is stored", () => {
    const html = render(undefined);
    const root = rootOf(html)!;

    expect(root.tagName.toLowerCase()).toBe("svg");
    expect(root.classList.contains("puck-anim-bounce")).toBe(false);
    expect(html).not.toContain("puck-anim-");
    expect(root.classList.contains("puck-dim")).toBe(true);
    expect(root.classList.contains("puck-typo")).toBe(true);
    expect(root.classList.contains("puck-block-root")).toBe(true);
  });

  it("renders byte-identical markup for an absent animation in canvas and page", () => {
    const publicHtml = render(undefined);
    const canvasHtml = render(undefined, {
      ...PUCK,
      isEditing: true,
      dragRef: () => undefined,
    });

    expect(publicHtml).toBe(canvasHtml);
  });

  it("puts the preset class on the single Icon root in canvas and page", () => {
    const publicHtml = render({ preset: "bounce" });
    const canvasHtml = render({ preset: "bounce" }, {
      ...PUCK,
      isEditing: true,
      dragRef: () => undefined,
    });

    expect(publicHtml).toBe(canvasHtml);

    const host = document.createElement("div");
    host.innerHTML = publicHtml;
    expect(host.children).toHaveLength(1);

    const root = host.firstElementChild as HTMLElement;
    expect(root.tagName.toLowerCase()).toBe("svg");
    expect(root.id).toBe("reviews-chevron");
    expect(root.classList.contains("puck-anim-bounce")).toBe(true);
    expect(root.classList.contains("puck-dim")).toBe(true);
    expect(root.classList.contains("puck-typo")).toBe(true);
    expect(root.classList.contains("puck-block-root")).toBe(true);
    expect(root.getAttribute("style")).toContain("--mt-d:8px");
    expect(root.getAttribute("style")).toContain("--tc-d:var(--primary)");
  });

  it("emits no class for a malformed stored animation", () => {
    for (const value of [
      null,
      "bounce",
      {},
      { preset: "spin-forever" },
      { preset: "bounce", trigger: "click" },
    ]) {
      const html = render(value);
      expect(html).not.toContain("puck-anim-");
    }
  });
});
