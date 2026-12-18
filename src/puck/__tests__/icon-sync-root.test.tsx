// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IconGlyph } from "../blocks/Icon/ui/icon-glyph";

/**
 * The Icon block is the editor's selection root, and Puck captures the portal
 * container of that root once when it mounts. The svg has to exist on the
 * first render, before Lucide's lazy glyph chunk resolves, or the block has no
 * element for the editor to attach to.
 */
let root: Root | null = null;
let container: HTMLDivElement | null = null;

function cleanup() {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
}

afterEach(cleanup);

async function waitForGlyph(host: HTMLElement) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (host.querySelector("svg path, svg circle, svg line, svg rect")) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
}

describe("the Icon block root", () => {
  it("renders an svg on the first commit and keeps the ref on it while the glyph loads", async () => {
    const ref = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(
        <IconGlyph ref={ref} name="star" className="puck-dim puck-typo" />,
      );
    });

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(ref).toHaveBeenCalled();
    expect(ref.mock.calls[0]?.[0]).toBe(svg);
    expect(svg!.classList.contains("lucide-star")).toBe(true);
    expect(svg!.classList.contains("puck-dim")).toBe(true);
    expect(svg!.getAttribute("aria-hidden")).toBe("true");

    await waitForGlyph(container);

    expect(container.querySelector("svg")).toBe(svg);
    expect(svg!.querySelector("path")).not.toBeNull();
  });
});
