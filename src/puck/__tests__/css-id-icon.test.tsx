// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The glyph loads lazily, so static markup would only have the empty svg
 * shell. The Icon block only forwards props to this primitive; a plain `svg`
 * keeps the assertion on the element the block owns.
 */
vi.mock("@/puck/blocks/Icon/ui/icon-glyph", () => ({
  IconGlyph: ({
    name: _name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

import { renderIconBlock } from "../blocks/Icon/render";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

function rootOf(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;

  return host.firstElementChild as HTMLElement | null;
}

describe("the CSS ID on the Icon block", () => {
  it("lands on the icon root in the canvas and on the page", () => {
    const props = {
      icon: { name: "star" as const },
      styles: { base: { layout: { cssId: "star" } } },
    };

    const canvasHtml = renderToStaticMarkup(
      renderIconBlock({
        ...props,
        id: "icon",
        puck: { ...PUCK, isEditing: true, dragRef: () => undefined },
      }),
    );
    const publicHtml = renderToStaticMarkup(
      renderIconBlock({ ...props, id: "icon", puck: PUCK }),
    );

    expect(rootOf(canvasHtml)?.id).toBe("star");
    expect(rootOf(publicHtml)?.id).toBe("star");
    expect(publicHtml).toBe(canvasHtml);
  });
});
