// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DecorationField } from "../fields/decoration";
import { config as pageEditorConfig } from "../config";
import { useEditorStore } from "../editor/store/use-editor-store";
import type { PuckStyles } from "../utils/style-tree";

/**
 * Field interaction tests for Decoration Hover authoring. The accordion is
 * presentation only; these tests drive the panel's actual controls and assert
 * the canonical style tree they write and the temporary preview state they set.
 */
vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

const panelState: {
  currentWidth: number;
  selectedProps: Record<string, unknown> | null;
} = {
  currentWidth: 1280,
  selectedProps: { id: "block" },
};

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector({
        appState: {
          ui: {
            viewports: { current: { width: panelState.currentWidth } },
          },
          data: { root: { props: {} } },
        },
        selectedItem: panelState.selectedProps
          ? { props: panelState.selectedProps }
          : null,
      }),
  };
});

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
  useEditorStore.getState().clearStyleStatePreview();
}

afterEach(cleanup);

function mountField(
  value: PuckStyles | undefined,
  options: {
    onChange?: ReturnType<typeof vi.fn>;
    viewportWidth?: number;
    selectedProps?: Record<string, unknown> | null;
  } = {},
) {
  cleanup();
  panelState.currentWidth = options.viewportWidth ?? 1280;
  panelState.selectedProps =
    "selectedProps" in options
      ? options.selectedProps ?? null
      : { id: "block" };

  const onChange = options.onChange ?? vi.fn();
  const field = DecorationField as Field;

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const FieldComponent = (field as CustomField<PuckStyles | undefined>)
    .render as unknown as ComponentType<Record<string, unknown>>;

  act(() => {
    root!.render(
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={value}
        onChange={onChange}
      />,
    );
  });

  return { container: container!, onChange };
}

function input(name: string) {
  const element = container!.querySelector<HTMLInputElement>(
    `input[name="${name}"], input#${name}`,
  );

  if (!element) throw new Error(`No input named "${name}"`);

  return element;
}

function type(inputElement: HTMLInputElement, text: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(inputElement, text);
    inputElement.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function clickControl(label: string) {
  const control = container!.querySelector<HTMLElement>(
    `[aria-label="${label}"]`,
  );

  if (!control) throw new Error(`No control labelled "${label}"`);

  act(() => {
    control.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function sliderThumb() {
  return container!.querySelector<HTMLElement>('[role="slider"]');
}

function pressOn(element: HTMLElement, key: string) {
  act(() => {
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

const BASE: PuckStyles = {
  base: {
    decoration: {
      desktop: { backgroundColor: "#111111", borderColor: "#ffffff" },
    },
  },
};

describe("Decoration Hover field", () => {
  it("shows Normal controls by default and no duration slider", () => {
    mountField(BASE);

    expect(input("backgroundColor").value).toBe("#111111");
    expect(container!.textContent).not.toContain("Transition duration");
    expect(sliderThumb()).toBeNull();
  });

  it("exposes Hover with the base value as fallback and writes sparse overrides", () => {
    const { onChange } = mountField(BASE);

    clickControl("Hover");

    // Unset Hover property displays the base Decoration value.
    expect(input("backgroundColor").value).toBe("#111111");
    expect(sliderThumb()).not.toBeNull();
    expect(container!.textContent).toContain("0.2s");

    type(input("backgroundColor"), "#00ff00");

    const lastCall = onChange.mock.calls.at(-1)?.[0] as PuckStyles | undefined;

    expect(lastCall?.base).toEqual(BASE.base);
    expect(lastCall?.states?.hover?.decoration?.values).toEqual({
      desktop: { backgroundColor: "#00ff00" },
    });
  });

  it("inherits wider Hover values at a narrower breakpoint and writes only the override", () => {
    const value: PuckStyles = {
      ...BASE,
      states: {
        hover: {
          decoration: {
            values: { desktop: { backgroundColor: "#000000" } },
          },
        },
      },
    };
    const onChange = vi.fn();
    mountField(value, { viewportWidth: 768, onChange });

    clickControl("Hover");

    // Desktop Hover value cascades to tablet; unset Hover border falls back to base.
    expect(input("backgroundColor").value).toBe("#000000");
    expect(input("borderColor").value).toBe("#ffffff");

    type(input("borderColor"), "#abcdef");

    const lastCall = onChange.mock.calls.at(-1)?.[0] as PuckStyles;

    expect(lastCall.base).toEqual(BASE.base);
    expect(lastCall.states?.hover?.decoration?.values).toEqual({
      desktop: { backgroundColor: "#000000" },
      tablet: { borderColor: "#abcdef" },
    });
  });

  it("resets a Hover override to the inherited value and drops the empty state", () => {
    const value: PuckStyles = {
      ...BASE,
      states: {
        hover: {
          decoration: {
            values: { desktop: { backgroundColor: "#000000" } },
          },
        },
      },
    };
    const onChange = vi.fn();
    mountField(value, { onChange });

    clickControl("Hover");

    const reset = container!.querySelector<HTMLButtonElement>(
      'button[title="Reset to default"]',
    );
    if (!reset) throw new Error("reset button missing");

    act(() => {
      reset.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onChange).toHaveBeenCalled();
    const lastCall = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(lastCall.states).toBeUndefined();
  });

  it("shows the group-local duration slider only in Hover and updates its own group", () => {
    const { onChange } = mountField(BASE);

    clickControl("Hover");

    const thumb = sliderThumb();
    if (!thumb) throw new Error("slider missing");

    expect(thumb.getAttribute("aria-valuemin")).toBe("0");
    expect(thumb.getAttribute("aria-valuemax")).toBe("2");
    expect(thumb.getAttribute("aria-valuenow")).toBe("0.2");

    pressOn(thumb, "ArrowRight");

    const lastCall = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(lastCall.base).toEqual(BASE.base);
    expect(lastCall.states?.hover?.decoration?.transitionDuration).toBeCloseTo(
      0.25,
    );
    expect(lastCall.states?.hover?.decoration?.values).toBeUndefined();

    clickControl("Normal");
    expect(sliderThumb()).toBeNull();
  });

  it("selects Hover per group without writing the document and previews the selected block", () => {
    const { onChange } = mountField(BASE);

    clickControl("Hover");

    expect(onChange).not.toHaveBeenCalled();
    expect(useEditorStore.getState().styleStatePreview).toMatchObject({
      blockId: "block",
      groups: { decoration: "hover" },
    });

    clickControl("Normal");

    expect(onChange).not.toHaveBeenCalled();
    expect(useEditorStore.getState().styleStatePreview.groups).toEqual({});
  });

  it("exposes Hover on a block's shared styles field and keeps the root base-only", () => {
    const field = pageEditorConfig.components.Text?.fields?.styles as Field;
    mountField(undefined, { onChange: vi.fn() });

    const FieldComponent = (field as CustomField<PuckStyles | undefined>)
      .render as unknown as ComponentType<Record<string, unknown>>;

    act(() => {
      root!.render(
        <FieldComponent
          field={field}
          name="styles"
          id="styles"
          value={BASE}
          onChange={vi.fn()}
        />,
      );
    });

    expect(container!.querySelector('[aria-label="Hover"]')).not.toBeNull();

    const rootField = pageEditorConfig.root?.fields?.styles as Field;
    const RootFieldComponent = (rootField as CustomField<PuckStyles | undefined>)
      .render as unknown as ComponentType<Record<string, unknown>>;

    act(() => {
      root!.render(
        <RootFieldComponent
          field={rootField}
          name="styles"
          id="styles"
          value={BASE}
          onChange={vi.fn()}
        />,
      );
    });

    expect(container!.querySelector('[aria-label="Hover"]')).toBeNull();
    expect(input("backgroundColor").value).toBe("#111111");
  });
});
