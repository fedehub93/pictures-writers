// @vitest-environment happy-dom
import type { CustomField } from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LayoutValue } from "../fields/layout";
import type { PuckStyles } from "../utils/style-tree";

/**
 * The field's accordion is presentation; these tests drive the panel content
 * itself. Mocking it away keeps the assertions about the CSS ID group instead
 * of Radix's collapsed state.
 */
vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

/**
 * The Layout field reads the selected viewport from Puck's store. The panel
 * renders desktop here; the CSS ID must not depend on that value.
 */
let currentWidth = 1280;

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector({
        appState: { ui: { viewports: { current: { width: currentWidth } } } },
      }),
  };
});

import {
  DisplayOnlyLayoutField,
  LayoutField,
  RootLayoutField,
} from "../fields/layout";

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

function mountField(
  field: typeof LayoutField,
  value: LayoutValue,
  onChange = vi.fn(),
  viewportWidth = 1280,
) {
  cleanup();
  currentWidth = viewportWidth;

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const layoutField = field as CustomField<PuckStyles>;
  const FieldComponent = layoutField.render as unknown as ComponentType<
    Record<string, unknown>
  >;
  const styles: PuckStyles = { base: { layout: value } };

  act(() => {
    root!.render(
      <FieldComponent
        field={layoutField}
        name="styles"
        id="styles"
        value={styles}
        onChange={onChange}
      />,
    );
  });

  return { container: container!, onChange };
}

function storedLayout(onChange: ReturnType<typeof vi.fn>): LayoutValue {
  const styles = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
  return styles.base?.layout ?? {};
}

function cssIdInput() {
  return container!.querySelector<HTMLInputElement>("#cssId");
}

/** The reset that belongs to the CSS ID group, not another Layout control. */
function resetButton() {
  return cssIdInput()!.parentElement!.querySelector<HTMLButtonElement>(
    "button[title='Reset to default']",
  );
}

/** React tracks its own value, so the input has to be typed through the setter. */
function dispatchInput(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the CSS ID control", () => {
  it("sits after the shared Separator at the bottom of the Layout panel", () => {
    mountField(LayoutField, {
      desktop: { display: "flex", justifyContent: "center" },
      cssId: "testimonials",
    });

    const separator = container!.querySelector(
      '[data-orientation="horizontal"]',
    );
    const input = cssIdInput();
    const label = [...container!.querySelectorAll("label")].find(
      (element) => element.textContent === "CSS ID",
    );

    expect(separator).not.toBeNull();
    expect(input).not.toBeNull();
    expect(label).not.toBeUndefined();

    expect(
      separator!.compareDocumentPosition(input!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(label!.htmlFor).toBe("cssId");
  });

  it("is available on a display-only leaf block", () => {
    mountField(DisplayOnlyLayoutField, { cssId: "testimonials" });

    expect(cssIdInput()).not.toBeNull();
  });

  it("is absent from the document Root", () => {
    mountField(RootLayoutField, {});

    expect(cssIdInput()).toBeNull();
    expect(
      [...container!.querySelectorAll("label")].some(
        (element) => element.textContent === "CSS ID",
      ),
    ).toBe(false);
  });

  it("shows the resulting fragment as the helper", () => {
    mountField(LayoutField, { cssId: "testimonials" });

    expect(cssIdInput()!.value).toBe("testimonials");
    expect(container!.textContent).toContain("#testimonials");
  });

  it("says when no fragment is set", () => {
    mountField(LayoutField, {});

    expect(cssIdInput()!.value).toBe("");
    expect(container!.textContent).toContain("No CSS ID");
  });

  it("normalizes the value the author types", () => {
    const { onChange } = mountField(LayoutField, {});

    dispatchInput(cssIdInput()!, "#Hero Section 2");

    const stored = storedLayout(onChange);
    expect(stored.cssId).toBe("herosection2");
    // The value is the block's, not the breakpoint's.
    expect(stored.desktop).toBeUndefined();
  });

  it("does not change when the canvas viewport changes", () => {
    const layout: LayoutValue = {
      desktop: { display: "flex" },
      cssId: "testimonials",
    };

    mountField(LayoutField, layout, vi.fn(), 1280);
    const desktopValue = cssIdInput()!.value;

    mountField(LayoutField, layout, vi.fn(), 360);
    const mobileValue = cssIdInput()!.value;

    expect(desktopValue).toBe("testimonials");
    expect(mobileValue).toBe("testimonials");
  });

  it("resets only the CSS ID, keeping the responsive layout", () => {
    const { onChange } = mountField(LayoutField, {
      desktop: { display: "flex" },
      cssId: "testimonials",
    });

    act(() => {
      resetButton()!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const stored = storedLayout(onChange);
    expect(stored.cssId).toBeUndefined();
    expect(stored.desktop).toEqual({ display: "flex" });
  });

  it("offers no reset when no CSS ID is set", () => {
    mountField(LayoutField, { desktop: { display: "flex" } });

    expect(resetButton()).toBeNull();
  });
});
