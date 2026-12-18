// @vitest-environment happy-dom
import type { CustomField, Data, PuckContext } from "@puckeditor/core";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HEADING_DEFAULT_PROPS } from "../blocks/defaults";
import {
  HEADING_DEFAULT_LEVEL,
  HEADING_LEVELS,
  HEADING_LEVEL_OPTIONS,
  type HeadingLevel,
} from "../blocks/Heading/level";
import { renderHeadingBlock } from "../blocks/Heading/render";
import type { HeadingProps } from "../blocks/Heading/types";
import { config } from "../config";
import { PuckRender } from "../render-config";

import { declarations, readPuckBaseRules } from "./helpers/css-rules";
import { installPuckBaseStyles } from "./helpers/puck-base-css";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const levelField = config.components.Heading.fields?.level as CustomField<
  HeadingLevel | undefined
>;

/** The level editor driven through the props the panel hands it. */
function renderLevelField(
  value: HeadingLevel | undefined,
  onChange: (value: HeadingLevel | undefined) => void = () => undefined,
): string {
  return renderToStaticMarkup(
    levelField.render({
      field: levelField,
      name: "level",
      id: "level",
      value,
      onChange,
    }),
  );
}

/** The one tag in SSR markup that carries `id="level"`. */
function levelTrigger(html: string): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)]
    .map(([match]) => match)
    .find((candidate) => candidate.includes('id="level"'));

  if (!tag) throw new Error("No level control in the markup.");
  return tag;
}

function classesOf(tag: string): string[] {
  return (tag.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
}

const renderHeading = (
  props: HeadingProps = {},
  puck: PuckContext = PUCK,
): string =>
  renderToStaticMarkup(renderHeadingBlock({ id: "heading", ...props, puck }));

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("Heading block", () => {
  it.each(HEADING_LEVELS)("emits a real <%s> element", (level) => {
    const html = renderHeading({ text: "Title", level });

    expect(html.startsWith(`<${level} `)).toBe(true);
    expect(html).toContain(`</${level}>`);
  });

  it("defaults a missing level to h2", () => {
    expect(renderHeading({ text: "Title" })).toContain("<h2 ");
  });

  it("degrades an unknown level to h2 instead of arbitrary markup", () => {
    const html = renderHeading({
      text: "Title",
      level: "h7" as HeadingLevel,
    });

    expect(html).toContain("<h2 ");
    expect(html).toContain("</h2>");
    expect(html).not.toContain("h7");
  });

  it("keeps the block root classes and style variables on the heading", () => {
    const html = renderHeading({
      text: "Title",
      level: "h3",
      styles: {
        base: {
          size: { desktop: { width: "100%" } },
          spacing: { desktop: { marginTop: "12px" } },
          typography: { desktop: { fontSize: "2rem" } },
          layout: { desktop: { display: "none" } },
        },
      },
    });

    expect(html).toContain(
      '<h3 class="block puck-dim puck-typo puck-block-root puck-rich-text puck-display puck-display-d"',
    );
    expect(html).toContain("--w-d:100%");
    expect(html).toContain("--mt-d:12px");
    expect(html).toContain("--fs-d:2rem");
  });

  it("paints authored decoration on the heading root", () => {
    const html = renderHeading({
      text: "Title",
      level: "h3",
      styles: {
        base: {
          decoration: {
            desktop: {
              backgroundColor: "var(--accent)",
              borderBottomWidth: "2px",
              borderStyle: "solid",
              borderColor: "var(--accent-foreground)",
              borderBottomLeftRadius: "8px",
              opacity: "0.9",
            },
            tablet: { backgroundColor: "var(--primary)" },
            mobile: { borderBottomWidth: "1px" },
          },
        },
      },
    });

    expect(html).toContain(
      '<h3 class="block puck-dim puck-typo puck-block-root puck-rich-text puck-deco"',
    );
    expect(html).toContain("--bgc-d:var(--accent)");
    expect(html).toContain("--bbw-d:2px");
    expect(html).toContain("--bs-d:solid");
    expect(html).toContain("--bc-d:var(--accent-foreground)");
    expect(html).toContain("--rbl-d:8px");
    expect(html).toContain("--op-d:0.9");
    expect(html).toContain("--bgc-t:var(--primary)");
    expect(html).toContain("--bbw-m:1px");
  });

  it("drops a reset decoration property and the decoration class when nothing remains", () => {
    const propertyReset = renderHeading({
      text: "Title",
      styles: {
        base: {
          decoration: {
            desktop: { backgroundColor: "#101010", opacity: undefined },
            mobile: { opacity: "0.5" },
          },
        },
      },
    });

    expect(propertyReset).toContain("--bgc-d:#101010");
    expect(propertyReset).not.toContain("--op-d");
    expect(propertyReset).not.toContain("--bgc-m");
    expect(propertyReset).toContain("--op-m:0.5");

    const cleared = renderHeading({
      text: "Title",
      styles: {
        base: {
          decoration: { desktop: { backgroundColor: undefined } },
        },
      },
    });

    expect(cleared).toBe(
      `<${HEADING_DEFAULT_LEVEL} class="block puck-dim puck-typo puck-block-root puck-rich-text">Title</${HEADING_DEFAULT_LEVEL}>`,
    );
  });

  it("leaves the default render otherwise unchanged", () => {
    const html = renderHeading(HEADING_DEFAULT_PROPS);

    // The render function is called directly, without Puck's rich text
    // transform, so the stored HTML reaches it as a string and is escaped.
    // Both real paths resolve the default through the shared descriptor.
    expect(html).toBe(
      `<${HEADING_DEFAULT_LEVEL} class="block puck-dim puck-typo puck-block-root puck-rich-text">&lt;p&gt;Heading&lt;/p&gt;</${HEADING_DEFAULT_LEVEL}>`,
    );
  });

  it("renders the empty container so the block keeps a root to select", () => {
    expect(renderHeading({})).toBe(
      `<${HEADING_DEFAULT_LEVEL} class="block puck-dim puck-typo puck-block-root puck-rich-text"></${HEADING_DEFAULT_LEVEL}>`,
    );
  });

  it("attaches Puck's drag ref to the heading element", () => {
    const dragRef = vi.fn();

    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        renderHeadingBlock({
          id: "heading",
          text: "Title",
          level: "h3",
          puck: { ...PUCK, dragRef },
        }),
      );
    });

    const heading = host.firstElementChild;

    expect(heading?.tagName).toBe("H3");
    expect(host.children).toHaveLength(1);
    expect(dragRef).toHaveBeenCalledWith(heading);
  });

  it("offers the same levels the render validates against", () => {
    expect(HEADING_LEVEL_OPTIONS.map((option) => option.value)).toEqual([
      ...HEADING_LEVELS,
    ]);
    expect(HEADING_DEFAULT_LEVEL).toBe("h2");
    expect(config.components.Heading.defaultProps?.level).toBe(
      HEADING_DEFAULT_LEVEL,
    );
  });

  it("edits the level with the panel's control box", () => {
    const html = renderLevelField("h3");
    const trigger = levelTrigger(html);
    const triggerClasses = classesOf(trigger);

    expect(html).toContain(">Level<");
    expect(trigger).toContain('data-size="sm"');
    expect(triggerClasses).toContain("px-2");
    expect(triggerClasses).toContain("text-xs!");
    expect(triggerClasses.some((name) => /^h-(\d|\()/.test(name))).toBe(false);
  });

  it("shows the level the page would emit for an unknown stored value", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        levelField.render({
          field: levelField,
          name: "level",
          id: "level",
          value: "h7" as HeadingLevel,
          onChange: () => undefined,
        }),
      );
    });

    expect(host.querySelector('[data-slot="select-value"]')?.textContent).toBe(
      HEADING_DEFAULT_LEVEL.toUpperCase(),
    );
    expect(
      host.querySelector('button[title="Reset to default"]'),
    ).not.toBeNull();
  });

  it("shows its reset only for an authored level", () => {
    expect(renderLevelField(undefined)).not.toContain("Reset to default");
    expect(renderLevelField(HEADING_DEFAULT_LEVEL)).not.toContain(
      "Reset to default",
    );
    expect(renderLevelField("h3")).toContain("Reset to default");
  });

  it("resets an authored level to the default through its props", () => {
    const onChange = vi.fn();

    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        levelField.render({
          field: levelField,
          name: "level",
          id: "level",
          value: "h3",
          onChange,
        }),
      );
    });

    const reset = host.querySelector('button[title="Reset to default"]');

    expect(reset).not.toBeNull();

    act(() => {
      (reset as HTMLButtonElement).click();
    });

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("puts the content first and the level before the style sections", () => {
    const keys = Object.keys(config.components.Heading.fields ?? {});

    expect(keys.indexOf("text")).toBeLessThan(keys.indexOf("level"));
    expect(keys.indexOf("level")).toBeLessThan(keys.indexOf("styles"));
  });
});

describe("public Heading rich-text renderer", () => {
  const publicHeadingDocument = (
    text?: unknown,
    level: HeadingLevel = "h2",
  ): Data => ({
    root: { props: {} },
    content: [
      {
        type: "Heading",
        props: {
          id: "heading",
          level,
          ...(text === undefined ? {} : { text }),
        },
      },
    ],
  });

  async function mountPublicHeading(data: Data) {
    if (root) act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;

    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(<PuckRender initialData={data} />);
    });
    await act(async () => {});

    const heading = host.querySelector(".puck-rich-text");

    if (!heading) throw new Error("public render has no rich text root");

    return heading as HTMLElement;
  }

  async function renderPublicHeading(text: unknown, level?: HeadingLevel) {
    return mountPublicHeading(publicHeadingDocument(text, level));
  }

  async function hydratePublicHeading(data: Data) {
    host = document.createElement("div");
    document.body.append(host);

    const serverMarkup = renderToStaticMarkup(
      <PuckRender initialData={data} />,
    );
    host.innerHTML = serverMarkup;

    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      root = hydrateRoot(host, <PuckRender initialData={data} />);
      await act(async () => {});
    } finally {
      errors.mockRestore();
    }

    return { serverMarkup, hydratedMarkup: host.innerHTML };
  }

  function expectCleanPublicHeading(heading: HTMLElement) {
    expect(heading.classList.contains("puck-rich-text")).toBe(true);
    expect(heading.querySelector(".rich-text")).toBeNull();
    expect(heading.querySelector("[class*='RichTextEditor']")).toBeNull();
    expect(heading.querySelector("[contenteditable]")).toBeNull();
    expect(heading.querySelector("[data-placeholder]")).toBeNull();
    expect(heading.querySelector("p")).toBeNull();
    expect(heading.querySelector("div")).toBeNull();
  }

  it("publishes the default <p>Heading</p> as plain heading content", async () => {
    const heading = await renderPublicHeading("<p>Heading</p>");

    expectCleanPublicHeading(heading);
    expect(heading.outerHTML).toBe(
      '<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text">Heading</h2>',
    );
  });

  it("uses the heading level and default content through Puck's Render", async () => {
    const defaulted = await renderPublicHeading(HEADING_DEFAULT_PROPS.text);
    expect(defaulted.outerHTML).toBe(
      '<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text">Heading</h2>',
    );

    const levelThree = await renderPublicHeading("Title", "h3");
    expect(levelThree.tagName).toBe("H3");
    expect(levelThree.textContent).toBe("Title");
  });

  it("keeps authored root classes and style variables on the published page", async () => {
    const heading = await mountPublicHeading({
      root: { props: {} },
      content: [
        {
          type: "Heading",
          props: {
            id: "heading",
            level: "h2",
            text: "<p>Title</p>",
            styles: {
              base: {
                spacing: { desktop: { marginTop: "12px" } },
                typography: { desktop: { fontSize: "2rem" } },
              },
            },
          },
        },
      ],
    });

    expectCleanPublicHeading(heading);
    expect(heading.className).toContain("puck-typo");
    expect(heading.style.getPropertyValue("--mt-d")).toBe("12px");
    expect(heading.style.getPropertyValue("--fs-d")).toBe("2rem");
  });

  it("flattens multiple paragraphs to inline content separated by <br>", async () => {
    const heading = await renderPublicHeading("<p>First</p><p>Second</p>");

    expectCleanPublicHeading(heading);
    expect(heading.outerHTML).toBe(
      '<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text">First<br>Second</h2>',
    );
  });

  it("keeps marks, inline links and highlights across paragraphs", async () => {
    const heading = await renderPublicHeading(
      '<p>One <strong>bold</strong> <em>italic</em> <a href="/blog/">link</a></p>' +
        '<p>Two <mark style="background-color: var(--accent)">highlight</mark></p>',
    );

    expectCleanPublicHeading(heading);
    expect(heading.innerHTML).toBe(
      'One <strong>bold</strong> <em>italic</em> <a href="/blog/">link</a>' +
        '<br>Two <mark style="background-color: var(--accent);">highlight</mark>',
    );
  });

  it("degrades unsafe links through the shared allow-list", async () => {
    const htmlAndUnsafe = await renderPublicHeading(
      '<p><a href="javascript:alert(1)">Click</a></p>' +
        '<p><a href="\u0001javascript:alert(1)">Also</a></p>',
    );

    expect(htmlAndUnsafe.innerHTML).toBe("Click<br>Also");
    expect(htmlAndUnsafe.querySelector("a")).toBeNull();
  });

  it("strips scripts and handlers from stored HTML", async () => {
    const heading = await renderPublicHeading(
      '<p>Safe<script>alert(1)</script><img src="x" onerror="alert(1)"></p>',
    );

    expect(heading.innerHTML).toBe("Safe");
  });

  it("publishes empty content as an empty heading root with no placeholder", async () => {
    for (const empty of ["", "<p></p>", undefined]) {
      const heading = await renderPublicHeading(empty);

      expectCleanPublicHeading(heading);
      expect(heading.outerHTML).toBe(
        '<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text"></h2>',
      );
    }
  });

  it("emits identical markup on the server and after hydration", async () => {
    const data = publicHeadingDocument(
      '<p>Hello <strong>bold</strong> <a href="/blog/">link</a> ' +
        '<mark style="background-color: var(--accent)">hi</mark></p>' +
        "<p>Second</p>",
    );
    const { serverMarkup, hydratedMarkup } = await hydratePublicHeading(data);

    expect(serverMarkup).toContain(
      '<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text">' +
        'Hello <strong>bold</strong> <a href="/blog/">link</a> ' +
        '<mark style="background-color: var(--accent);">hi</mark><br>Second</h2>',
    );
    expect(serverMarkup).not.toContain("RichTextEditor");
    expect(serverMarkup).not.toContain('class="rich-text"');
    expect(serverMarkup).not.toContain("<p>");
    expect(hydratedMarkup).toBe(serverMarkup);
  });
});

describe("rich text container stylesheet", () => {
  const rules = readPuckBaseRules();

  const ruleFor = (selector: string) => {
    const rule = rules.find(
      (candidate) => candidate.selector === selector && !candidate.media,
    );

    if (!rule) throw new Error(`puck-base.css has no rule for ${selector}`);

    return rule;
  };

  it("spaces adjacent paragraphs in em", () => {
    expect(
      declarations(ruleFor(".puck-rich-text p + p")).get("margin-top"),
    ).toBe("1em");
  });

  it("paints decoration on the heading root through .puck-deco", () => {
    const cleanup = installPuckBaseStyles();
    const host = document.createElement("div");

    try {
      host.innerHTML = renderHeading({
        text: "Title",
        level: "h3",
        styles: {
          base: {
            decoration: {
              desktop: {
                backgroundColor: "rgb(16, 16, 16)",
                opacity: "0.9",
                borderTopWidth: "2px",
                borderStyle: "solid",
                borderColor: "rgb(0, 0, 0)",
                borderTopLeftRadius: "8px",
              },
            },
          },
        },
      });
      document.body.append(host);

      const root = host.querySelector("h3") as HTMLElement;
      const style = window.getComputedStyle(root);

      expect(style.backgroundColor).toBe("rgb(16, 16, 16)");
      expect(style.opacity).toBe("0.9");
      expect(style.borderTopWidth).toBe("2px");
      expect(style.borderTopLeftRadius).toBe("8px");
    } finally {
      host.remove();
      cleanup();
    }
  });

  it("zeroes the outer margin of the first and last child", () => {
    expect(
      declarations(ruleFor(".puck-rich-text :first-child")).get("margin-top"),
    ).toBe("0");
    expect(
      declarations(ruleFor(".puck-rich-text :last-child")).get("margin-bottom"),
    ).toBe("0");
  });
});
