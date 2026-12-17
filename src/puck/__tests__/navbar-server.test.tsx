import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

import { NavbarBlockServer } from "../blocks/NavbarBlock/server";
import type { NavbarBlockProps } from "../blocks/NavbarBlock/types";

describe("NavbarBlock server render", () => {
  it("resolves the menu links and forwards spacing and decoration", async () => {
    const element = await NavbarBlockServer({
      content: {
        items: [
          {
            type: "link",
            label: "Blog",
            link: { type: "external", url: "/blog/" },
          },
        ],
        layout: "compact",
      },
      styles: {
        base: {
          spacing: { desktop: { marginTop: "12px" } },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
      appearance: { desktop: { fontSize: "1.25rem" } },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain('href="/blog"');
    expect(html).toContain("puck-dim puck-deco");
    expect(html).toContain("puck-block-root");
    expect(html).toContain("--mt-d:12px");
    expect(html).toContain("--bgc-d:var(--accent)");
    expect(html).toContain("--nav-fs-d:1.25rem");
    expect(html).toContain("--nav-fs-m:1.25rem");
  });

  it("forwards the animation prop to the public markup", async () => {
    const element = await NavbarBlockServer({
      content: {
        items: [
          {
            type: "link",
            label: "Blog",
            link: { type: "external", url: "/blog/" },
          },
        ],
        layout: "compact",
      },
      animation: { preset: "float", trigger: "hover" },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("puck-anim-float puck-anim-hover");
    expect(html).toContain("puck-block-root");
  });

  it("ignores legacy top-level style props", async () => {
    const element = await NavbarBlockServer({
      content: {
        items: [
          {
            type: "link",
            label: "Blog",
            link: { type: "external", url: "/blog/" },
          },
        ],
        layout: "compact",
      },
      spacing: { desktop: { marginTop: "12px" } },
      decoration: { desktop: { backgroundColor: "var(--accent)" } },
    } as NavbarBlockProps);

    const html = renderToStaticMarkup(element);

    expect(html).not.toContain("--mt-d:12px");
    expect(html).not.toContain("--bgc-d:var(--accent)");
  });
});
