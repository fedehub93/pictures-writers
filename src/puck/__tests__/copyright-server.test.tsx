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

import { CopyrightServer } from "../blocks/Copyright/server";
import type { CopyrightBlockProps } from "../blocks/Copyright/types";
import { acquireSettingsFixture, type SettingsFixture } from "./settings-fixture";

let fixture: SettingsFixture;

beforeAll(async () => {
  fixture = await acquireSettingsFixture();
});

beforeEach(async () => {
  await db.settings.update({
    where: { id: fixture.id },
    data: { siteName: "Acme Test Site" },
  });
});

afterAll(async () => {
  await fixture.restore();
});

describe("Copyright server render", () => {
  it("reads the site name from Settings", async () => {
    const element = await CopyrightServer({ content: { showYear: true } });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("©");
    expect(html).toContain(String(new Date().getFullYear()));
    expect(html).toContain("Acme Test Site");
    expect(html).toContain("--fs-d:0.875rem");
  });

  it("ignores legacy top-level style props in the public markup", async () => {
    const element = await CopyrightServer({
      content: { showYear: true },
      typography: { desktop: { fontSize: "1rem" } },
      spacing: { desktop: { marginTop: "8px" } },
    } as CopyrightBlockProps);

    const html = renderToStaticMarkup(element);

    expect(html).toContain("puck-dim puck-typo");
    expect(html).toContain("puck-block-root");
    expect(html).not.toContain("--fs-d:1rem");
    expect(html).not.toContain("--mt-d:8px");
    expect(html).toContain("--fs-d:0.875rem");
  });

  it("forwards styles.base typography and spacing to the public markup", async () => {
    const element = await CopyrightServer({
      content: { showYear: true },
      styles: {
        base: {
          typography: { desktop: { fontSize: "1rem" } },
          spacing: { desktop: { marginTop: "8px" } },
        },
      },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("--fs-d:1rem");
    expect(html).toContain("--mt-d:8px");
  });

  it("forwards the animation prop to the public markup", async () => {
    const element = await CopyrightServer({
      content: { showYear: true },
      animation: { preset: "pulse" },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("puck-anim-pulse");
    expect(html).toContain("puck-block-root");
  });

  it("renders the authored extra text and links", async () => {
    const element = await CopyrightServer({
      content: {
        showYear: true,
        extraText: "All rights reserved.",
        links: [
          {
            link: {
              type: "external",
              url: "https://example.com/",
              label: "Terms",
            },
          },
        ],
      },
    });

    const html = renderToStaticMarkup(element);

    expect(html).toContain("All rights reserved.");
    expect(html).toContain(">Terms</a>");
  });
});
