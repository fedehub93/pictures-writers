// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { renderTextBlock } from "../blocks/Text/render";
import type { TypographyProps } from "../fields/typography";
import {
  resolveLineHeightAt,
  type LineHeightResolution,
} from "../fields/typography/line-height";
import { TypographyView } from "../fields/typography/ui/view/typography-view";
import { getTypographyVars } from "../utils/get-style-vars";
import type { Responsive } from "../utils/responsive";
import { declarations, readPuckBaseRules } from "./helpers/css-rules";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

function renderTypography(typography: Responsive<TypographyProps>) {
  return renderToStaticMarkup(
    renderTextBlock({
      id: "text",
      puck: PUCK,
      text: "Styled",
      styles: { base: { typography } },
    }),
  );
}

describe("font-size presets with paired line heights", () => {
  it.each([
    ["XS", "0.75rem", "1.333"],
    ["SM", "0.875rem", "1.429"],
    ["BASE", "1rem", "1.5"],
    ["LG", "1.125rem", "1.556"],
    ["XL", "1.25rem", "1.4"],
    ["2XL", "1.5rem", "1.333"],
    ["3XL", "1.875rem", "1.2"],
    ["4XL", "2.25rem", "1.111"],
    ["5XL", "3rem", "1"],
    ["6XL", "3.75rem", "1"],
  ])(
    "derives the paired default for %s (%s -> %s)",
    (_label, fontSize, lineHeight) => {
      const vars = getTypographyVars({ desktop: { fontSize } });

      expect(vars["--lh-d"]).toBe(lineHeight);
    },
  );

  it("matches the exact preset value and unit, not an equivalent value", () => {
    expect(
      getTypographyVars({ desktop: { fontSize: "24px" } })["--lh-d"],
    ).toBeUndefined();
    expect(
      getTypographyVars({ desktop: { fontSize: "1.50rem" } })["--lh-d"],
    ).toBeUndefined();
  });

  it("leaves custom or missing font sizes without a paired default", () => {
    expect(getTypographyVars({ desktop: {} })).toEqual({});
    expect(
      getTypographyVars({ desktop: { fontSize: "clamp(1rem, 2vw, 2rem)" } })[
        "--lh-d"
      ],
    ).toBeUndefined();
  });

  it("lets an explicit override win over the paired default", () => {
    const vars = getTypographyVars({
      desktop: { fontSize: "3rem", lineHeight: "1.4" },
    });

    expect(vars["--lh-d"]).toBe("1.4");
  });

  it("keeps an explicit override when the font-size preset changes", () => {
    const override = { desktop: { lineHeight: "1.6" } };
    const first = getTypographyVars({
      desktop: { fontSize: "1.5rem", ...override.desktop },
    });
    const changed = getTypographyVars({
      desktop: { fontSize: "3.75rem", ...override.desktop },
    });

    expect(first["--lh-d"]).toBe("1.6");
    expect(changed["--lh-d"]).toBe("1.6");
  });

  it("emits paired defaults at the breakpoint that changes the font size", () => {
    const vars = getTypographyVars({
      desktop: { fontSize: "1.5rem" },
      tablet: { fontSize: "1.875rem" },
    });

    expect(vars["--lh-d"]).toBe("1.333");
    expect(vars["--lh-t"]).toBe("1.2");
    expect(vars["--lh-m"]).toBeUndefined();
  });

  it("prefers the current breakpoint's paired default over a wider override", () => {
    const vars = getTypographyVars({
      desktop: { lineHeight: "1.5" },
      tablet: { fontSize: "0.75rem" },
    });

    expect(vars["--lh-d"]).toBe("1.5");
    expect(vars["--lh-t"]).toBe("1.333");
  });

  it("inherits a wider override when the narrower breakpoint has no local choice", () => {
    const vars = getTypographyVars({
      desktop: { fontSize: "1.5rem", lineHeight: "1.5" },
      tablet: {},
      mobile: { fontSize: "24px" },
    });

    expect(vars["--lh-d"]).toBe("1.5");
    expect(vars["--lh-t"]).toBeUndefined();
    expect(vars["--lh-m"]).toBeUndefined();
  });

  it("inherits a wider paired default when the narrower breakpoint has no local choice", () => {
    const vars = getTypographyVars({
      desktop: { fontSize: "1.5rem" },
      tablet: {},
    });

    expect(vars["--lh-d"]).toBe("1.333");
    expect(vars["--lh-t"]).toBeUndefined();
  });

  it("renders paired defaults and overrides through the block root", () => {
    const html = renderTypography({
      desktop: { fontSize: "3.75rem" },
      tablet: { fontSize: "1.5rem", lineHeight: "1.5" },
    });

    expect(html).toContain("--fs-d:3.75rem");
    expect(html).toContain("--lh-d:1");
    expect(html).toContain("--lh-t:1.5");
  });
});

let root: ReturnType<typeof createRoot> | null = null;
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

function renderView(
  overrides: {
    currentValues?: Partial<TypographyProps>;
    renderValues?: TypographyProps;
    resolvedLineHeight?: LineHeightResolution;
    resetProp?: (key: keyof TypographyProps) => void;
    onUpdate?: (values: Partial<TypographyProps>) => void;
  } = {},
) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(
      <TypographyView
        currentValues={overrides.currentValues ?? {}}
        renderValues={overrides.renderValues ?? {}}
        resolvedLineHeight={overrides.resolvedLineHeight}
        resetProp={overrides.resetProp ?? (() => undefined)}
        onUpdate={overrides.onUpdate ?? (() => undefined)}
      />,
    );
  });
}

function renderControlledView(initial: TypographyProps) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  function ControlledView() {
    const [values, setValues] = useState<TypographyProps>(initial);
    const state = { desktop: values };

    return (
      <TypographyView
        currentValues={values}
        renderValues={values}
        resolvedLineHeight={resolveLineHeightAt(state, "desktop")}
        resetProp={(key) => {
          setValues((current) => {
            const next = { ...current };
            delete next[key];
            return next;
          });
        }}
        onUpdate={(updates) =>
          setValues((current) => ({ ...current, ...updates }))
        }
      />
    );
  }

  act(() => {
    root!.render(<ControlledView />);
  });
}

function fontSizes() {
  return container!.querySelector<HTMLInputElement>('input[name="fontSize"]')!;
}

function openFontSizePresets() {
  act(() => {
    fontSizes().focus();
  });
}

function lineHeightInput() {
  return container!.querySelector<HTMLInputElement>(
    'input[name="lineHeight"]',
  )!;
}

function openPresets() {
  act(() => {
    lineHeightInput().focus();
  });
}

function preset(label: string) {
  const match = [...document.querySelectorAll("button")].find(
    (el) => el.querySelector("span.font-semibold")?.textContent?.trim() === label,
  );
  if (!match) throw new Error(`No preset labelled "${label}"`);
  return match;
}

function click(el: HTMLElement) {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function type(input: HTMLInputElement, text: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function pressEnter(input: HTMLInputElement) {
  act(() => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
}

describe("Typography Line height control", () => {
  it("offers the 6XL font-size preset at 60px", () => {
    renderView({});

    openFontSizePresets();

    expect(preset("6XL").textContent).toContain("60px");
    expect(preset("6XL").textContent).toContain("3.75rem");
  });

  it("shows the paired default as its placeholder when there is no override", () => {
    renderView({ renderValues: { fontSize: "1.875rem" } });

    expect(lineHeightInput().value).toBe("");
    expect(lineHeightInput().placeholder).toBe("default (1.2)");
  });

  it("keeps the paired default when a local preset beats a wider override", () => {
    renderView({
      currentValues: { fontSize: "1.5rem" },
      renderValues: { fontSize: "1.5rem", lineHeight: "1.4" },
    });

    expect(lineHeightInput().value).toBe("");
    expect(lineHeightInput().placeholder).toBe("default (1.333)");
  });

  it("reports the inherited paired default when the local font size is custom", () => {
    renderView({
      currentValues: { fontSize: "24px" },
      renderValues: { fontSize: "24px" },
      resolvedLineHeight: resolveLineHeightAt(
        {
          desktop: { fontSize: "1.5rem" },
          tablet: { fontSize: "24px" },
        },
        "tablet",
      ),
    });

    expect(lineHeightInput().value).toBe("");
    expect(lineHeightInput().placeholder).toBe("default (1.333)");
  });

  it("shows the effective override value when one is set", () => {
    renderView({
      currentValues: { lineHeight: "1.4" },
      renderValues: { fontSize: "1.5rem", lineHeight: "1.4" },
    });

    expect(lineHeightInput().value).toBe("1.4");
  });

  it("shows an inherited override value from a wider breakpoint", () => {
    renderView({ renderValues: { lineHeight: "1.5" } });

    expect(lineHeightInput().value).toBe("1.5");
  });

  it("accepts a free unitless number", () => {
    const updates: Partial<TypographyProps>[] = [];
    renderView({ onUpdate: (values) => updates.push(values) });

    type(lineHeightInput(), "1.6");
    pressEnter(lineHeightInput());

    expect(updates.at(-1)).toEqual({ lineHeight: "1.6" });
  });

  it("accepts length and percentage units", () => {
    const updates: Partial<TypographyProps>[] = [];
    renderView({ onUpdate: (values) => updates.push(values) });

    type(lineHeightInput(), "24px");
    pressEnter(lineHeightInput());

    expect(updates.at(-1)).toEqual({ lineHeight: "24px" });

    type(lineHeightInput(), "150%");
    pressEnter(lineHeightInput());

    expect(updates.at(-1)).toEqual({ lineHeight: "150%" });
  });

  it("accepts the normal keyword", () => {
    const updates: Partial<TypographyProps>[] = [];
    renderView({ onUpdate: (values) => updates.push(values) });

    type(lineHeightInput(), "normal");
    pressEnter(lineHeightInput());

    expect(updates.at(-1)).toEqual({ lineHeight: "normal" });
  });

  it("offers the named override presets and stores one explicitly", () => {
    const updates: Partial<TypographyProps>[] = [];
    renderView({
      renderValues: { fontSize: "1.5rem" },
      onUpdate: (values) => updates.push(values),
    });

    openPresets();

    for (const label of [
      "NONE",
      "TIGHT",
      "SNUG",
      "NORMAL",
      "RELAXED",
      "LOOSE",
    ]) {
      expect(preset(label)).toBeDefined();
    }

    click(preset("RELAXED"));

    expect(updates.at(-1)).toEqual({ lineHeight: "1.625" });
  });

  it("resets the override back to the paired default", () => {
    renderControlledView({ fontSize: "1.5rem", lineHeight: "1.4" });

    expect(lineHeightInput().value).toBe("1.4");

    const resetButton = container!
      .querySelector('label[for="lineHeight"]')
      ?.closest("div")
      ?.querySelector<HTMLButtonElement>('button[title="Reset to default"]');

    if (!resetButton) throw new Error("Line height reset button is missing");

    click(resetButton);

    expect(lineHeightInput().value).toBe("");
    expect(lineHeightInput().placeholder).toBe("default (1.333)");
  });

  it("updates the paired default when the font-size preset changes", () => {
    renderControlledView({ fontSize: "1.5rem" });

    expect(lineHeightInput().placeholder).toBe("default (1.333)");

    openFontSizePresets();
    click(preset("3XL"));

    expect(fontSizes().value).toBe("1.875");
    expect(lineHeightInput().placeholder).toBe("default (1.2)");
  });

  it("keeps an explicit override when the font-size preset changes", () => {
    renderControlledView({ fontSize: "1.5rem", lineHeight: "1.4" });

    openFontSizePresets();
    click(preset("3XL"));

    expect(fontSizes().value).toBe("1.875");
    expect(lineHeightInput().value).toBe("1.4");
  });
});

describe("line-height stylesheet ladder", () => {
  const rules = readPuckBaseRules();

  const lineHeightOf = (selector: string, media: string | null) => {
    for (const rule of rules) {
      if (rule.media !== media) continue;
      if (
        !rule.selector
          .split(",")
          .map((part) => part.trim())
          .includes(selector)
      ) {
        continue;
      }

      const value = declarations(rule).get("line-height");
      if (value !== undefined) return value;
    }

    throw new Error(
      `${selector} has no line-height in puck-base.css (media: ${media ?? "none"})`,
    );
  };

  it("expresses the desktop -> tablet -> mobile fallback chain", () => {
    expect(lineHeightOf(".puck-typo", null)).toBe("var(--lh-d)");
    expect(lineHeightOf(".puck-typo", "@media (max-width: 1023px)")).toBe(
      "var(--lh-t, var(--lh-d))",
    );
    expect(lineHeightOf(".puck-typo", "@media (max-width: 767px)")).toBe(
      "var(--lh-m, var(--lh-t, var(--lh-d)))",
    );
  });
});
