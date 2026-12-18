import { renderToStaticMarkup } from "react-dom/server";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "@/shared/lib/db";

import { BrandServer } from "../blocks/Brand/server";
import type { BrandBlockProps } from "../blocks/Brand/types";
import { acquireSettingsFixture, type SettingsFixture } from "./settings-fixture";

let fixture: SettingsFixture;

beforeAll(async () => {
  fixture = await acquireSettingsFixture();
});

beforeEach(async () => {
  await db.settings.update({
    where: { id: fixture.id },
    data: { siteName: "Acme Test Site", logoUrl: "/acme-logo.png" },
  });
});

afterAll(async () => {
  await fixture.restore();
});

describe("Brand server render", () => {
  it("reads the site name and logo from Settings", async () => {
    const element = await BrandServer({});

    const html = renderToStaticMarkup(element);

    expect(html).toContain("Acme Test Site");
    expect(html).toContain('src="/acme-logo.png"');
    expect(html).toContain("--fs-d:1.125rem");
  });

  it("ignores legacy top-level style props in the public markup", async () => {
    const element = await BrandServer({
      typography: { desktop: { fontSize: "1.25rem" } },
      spacing: { desktop: { marginTop: "8px" } },
    } as BrandBlockProps);

    const html = renderToStaticMarkup(element);

    expect(html).toContain("puck-dim puck-typo");
    expect(html).not.toContain("--fs-d:1.25rem");
    expect(html).not.toContain("--mt-d:8px");
    expect(html).toContain("--fs-d:1.125rem");
  });

  it("forwards styles.base typography and spacing to the public markup", async () => {
    const element = await BrandServer({
      styles: {
        base: {
          typography: { desktop: { fontSize: "1.25rem" } },
          spacing: { desktop: { marginTop: "8px" } },
        },
      },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("--fs-d:1.25rem");
    expect(html).toContain("--mt-d:8px");
  });

  it("forwards the animation prop to the public markup", async () => {
    const element = await BrandServer({
      content: { showLogo: false, showSiteName: true },
      animation: { preset: "bounce" },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("puck-anim-bounce");
    expect(html).toContain("puck-block-root");
  });

  it("reads the nested content object", async () => {
    const element = await BrandServer({
      content: { showLogo: false, showSiteName: true },
    });

    const html = renderToStaticMarkup(element);

    expect(html).not.toContain("<img");
    expect(html).toContain("Acme Test Site");
  });
});
