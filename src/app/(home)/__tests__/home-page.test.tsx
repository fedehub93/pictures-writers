import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  home: null as null | { puckData: unknown },
}));

vi.mock("@/modules/pages/server/queries", () => ({
  getHomePage: async () => state.home,
}));

vi.mock("@/puck/render-config", () => ({
  PuckRender: ({ initialData }: { initialData: unknown }) => (
    <div data-testid="puck">{JSON.stringify(initialData)}</div>
  ),
}));

vi.mock("../_components/legacy-home", () => ({
  LegacyHome: () => <div data-testid="legacy-home" />,
}));

vi.mock("../_components/seo/home-metadata", () => ({
  getHomeMetadata: async () => ({ title: "Home from the Page" }),
}));

import HomePage, { generateMetadata } from "../page";

describe("/ renders the Installation Home", () => {
  beforeEach(() => {
    state.home = null;
  });

  it("falls back to the legacy Home when no Home is assigned", async () => {
    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain("legacy-home");
    expect(html).not.toContain("puck");
  });

  it("renders the live Home document when one is assigned", async () => {
    state.home = {
      puckData: { root: {}, content: [{ type: "Heading", props: {} }] },
    };

    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain("puck");
    expect(html).toContain("Heading");
    expect(html).not.toContain("legacy-home");
  });

  it("renders an empty editorial page when the live Home has no document", async () => {
    state.home = { puckData: null };

    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain("puck");
    expect(html).not.toContain("legacy-home");
  });

  it("exports the Home metadata as the `/` document metadata", async () => {
    await expect(generateMetadata()).resolves.toEqual({
      title: "Home from the Page",
    });
  });
});
