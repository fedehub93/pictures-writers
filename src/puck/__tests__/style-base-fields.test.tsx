// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, useState, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config as pageEditorConfig, editorComponentConfigs } from "../config";
import { DecorationField } from "../fields/decoration";
import { LayoutField } from "../fields/layout";
import { SizeField } from "../fields/size";
import { SpacingField } from "../fields/spacing";
import { TypographyField } from "../fields/typography";
import { RootEditor } from "../root";
import { HeaderRootEditor } from "../root/header";
import type { PuckStyles } from "../utils/style-tree";

/**
 * The fields' accordions are presentation; these tests drive the panel
 * controls themselves so assertions stay about the value written to `styles`.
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
  rootProps: Record<string, unknown>;
} = {
  currentWidth: 1280,
  selectedProps: {},
  rootProps: {},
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
          data: { root: { props: panelState.rootProps } },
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
}

afterEach(cleanup);

function mountField(
  field: Field,
  value: PuckStyles | undefined,
  onChange = vi.fn(),
  options: {
    selectedProps?: Record<string, unknown> | null;
    rootProps?: Record<string, unknown>;
    viewportWidth?: number;
  } = {},
) {
  cleanup();
  panelState.currentWidth = options.viewportWidth ?? 1280;
  panelState.selectedProps =
    "selectedProps" in options ? options.selectedProps ?? null : { id: "block" };
  panelState.rootProps = options.rootProps ?? {};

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

function styleGroupKeys() {
  return Array.from(
    container!.querySelectorAll<HTMLElement>("[data-style-group]"),
  ).map((row) => row.dataset.styleGroup);
}

function input(name: string) {
  const element = container!.querySelector<HTMLInputElement>(
    `input[name="${name}"], input#${name}`,
  );

  if (!element) throw new Error(`No input named "${name}"`);

  return element;
}

function groupInput(groupKey: string, name: string) {
  const group = container!.querySelector<HTMLElement>(
    `[data-style-group="${groupKey}"]`,
  );
  const element = group?.querySelector<HTMLInputElement>(
    `input[name="${name}"], input#${name}`,
  );

  if (!element) throw new Error(`No input named "${name}" in "${groupKey}"`);

  return element;
}

function quickReset(label: string) {
  const labelElement = Array.from(
    container!.querySelectorAll<HTMLLabelElement>(
      '[data-style-group="quick"] label',
    ),
  ).find((element) => element.textContent?.trim() === label);
  const button = labelElement?.parentElement?.querySelector<HTMLButtonElement>(
    'button[title="Reset to default"]',
  );

  if (!button) throw new Error(`No reset button for "${label}"`);

  return button;
}

function quickButton(label: string) {
  const button = container!.querySelector<HTMLButtonElement>(
    `[data-style-group="quick"] button[aria-label="${label}"]`,
  );

  if (!button) throw new Error(`No quick button "${label}"`);

  return button;
}

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function customAlignmentHint() {
  return (
    Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-style-group="quick"] span',
      ),
    ).find((element) => element.textContent?.trim() === "Custom") ?? null
  );
}

function expectNoAlignmentSelected() {
  expect(
    (["Left", "Center", "Right"] as const).every(
      (label) => quickButton(label).getAttribute("data-state") === "off",
    ),
  ).toBe(true);
}

function mountControlledField(
  field: Field,
  initialValue: PuckStyles | undefined,
  options: { viewportWidth?: number } = {},
) {
  cleanup();
  panelState.currentWidth = options.viewportWidth ?? 1280;
  panelState.selectedProps = { id: "block" };
  panelState.rootProps = {};

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const FieldComponent = (field as CustomField<PuckStyles | undefined>)
    .render as unknown as ComponentType<Record<string, unknown>>;
  let latest: PuckStyles | undefined = initialValue;

  function Harness() {
    const [value, setValue] = useState(initialValue);
    latest = value;

    return (
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={value}
        onChange={setValue}
      />
    );
  }

  act(() => {
    root!.render(<Harness />);
  });

  return { getValue: () => latest };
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

function pressEnter(inputElement: HTMLInputElement) {
  act(() => {
    inputElement.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
}

const EXISTING_STYLES: PuckStyles = {
  base: {
    layout: { desktop: { display: "flex" }, cssId: "hero" },
    size: { desktop: { width: "50%" } },
    spacing: { desktop: { marginTop: "12px" } },
    typography: {
      desktop: { fontSize: "1.25rem", color: "#123456" },
    },
    decoration: {
      desktop: { backgroundColor: "#111111" },
    },
  },
  states: {
    hover: {
      decoration: {
        values: { desktop: { backgroundColor: "#000000" } },
        transitionDuration: 0.2,
      },
    },
  },
};

describe("style base fields", () => {
  it("reads and writes Layout under styles.base", () => {
    const { onChange } = mountField(LayoutField, EXISTING_STYLES);

    expect(input("cssId").value).toBe("hero");

    type(input("cssId"), "Hero Two");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        ...EXISTING_STYLES.base,
        layout: {
          desktop: { display: "flex" },
          cssId: "herotwo",
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("reads and writes Size under styles.base", () => {
    const { onChange } = mountField(SizeField, EXISTING_STYLES);

    expect(input("width").value).toBe("50");

    type(input("width"), "24");
    pressEnter(input("width"));

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        ...EXISTING_STYLES.base,
        size: {
          desktop: { width: "24%" },
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("reads and writes Spacing under styles.base", () => {
    const { onChange } = mountField(SpacingField, EXISTING_STYLES);

    expect(input("marginTop").value).toBe("12");

    type(input("marginTop"), "20");
    pressEnter(input("marginTop"));

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        ...EXISTING_STYLES.base,
        spacing: {
          desktop: { marginTop: "20px" },
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("reads and writes Typography under styles.base", () => {
    const { onChange } = mountField(TypographyField, EXISTING_STYLES);

    expect(input("color").value).toBe("#123456");

    type(input("color"), "#ff0000");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        ...EXISTING_STYLES.base,
        typography: {
          desktop: { fontSize: "1.25rem", color: "#ff0000" },
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("reads and writes Decoration under styles.base", () => {
    const { onChange } = mountField(DecorationField, EXISTING_STYLES);

    expect(input("backgroundColor").value).toBe("#111111");

    type(input("backgroundColor"), "#00ff00");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        ...EXISTING_STYLES.base,
        decoration: {
          desktop: { backgroundColor: "#00ff00" },
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("keeps every shared group control on a block that exposes them all", () => {
    const field = editorComponentConfigs.Text?.fields?.styles as Field;
    const { onChange } = mountField(field, EXISTING_STYLES);

    const controls = {
      layout: input("cssId"),
      size: input("width"),
      spacing: input("marginTop"),
      typography: input("color"),
      decoration: input("backgroundColor"),
    };

    expect(controls.layout.value).toBe("hero");
    expect(controls.size.value).toBe("50");
    expect(controls.spacing.value).toBe("12");
    expect(controls.typography.value).toBe("#123456");
    expect(controls.decoration.value).toBe("#111111");
    expect(
      controls.layout.compareDocumentPosition(controls.size) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      controls.size.compareDocumentPosition(controls.spacing) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      controls.spacing.compareDocumentPosition(controls.typography) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      controls.typography.compareDocumentPosition(controls.decoration) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    type(controls.spacing, "20");
    pressEnter(controls.spacing);

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        spacing: {
          desktop: { marginTop: "20px" },
        },
      },
    });
  });

  it("keeps the document root layout controls in the root styles field", () => {
    const field = RootEditor.fields?.styles as Field;

    mountField(field, EXISTING_STYLES);

    expect(container!.querySelector("#cssId")).toBeNull();
    expect(container!.textContent).not.toContain("None");
    expect(input("width").value).toBe("50");
    expect(input("marginTop").value).toBe("12");
    expect(input("backgroundColor").value).toBe("#111111");
  });

  it("writes Layout at the selected tablet breakpoint under styles.base", () => {
    const field = editorComponentConfigs.Text?.fields?.styles as Field;
    const { onChange } = mountField(field, EXISTING_STYLES, vi.fn(), {
      viewportWidth: 768,
    });

    const blockOption = container!.querySelector<HTMLElement>(
      '[aria-label="Block"]',
    );
    expect(blockOption).not.toBeNull();

    act(() => {
      blockOption!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        layout: {
          desktop: { display: "flex" },
          tablet: { display: "block" },
          cssId: "hero",
        },
      },
    });
  });

  it("writes Size at the selected tablet breakpoint under styles.base", () => {
    const field = editorComponentConfigs.Text?.fields?.styles as Field;
    const { onChange } = mountField(field, EXISTING_STYLES, vi.fn(), {
      viewportWidth: 768,
    });

    // The desktop value cascades down to tablet in the panel.
    expect(input("width").value).toBe("50");

    type(input("width"), "24");
    pressEnter(input("width"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        size: {
          desktop: { width: "50%" },
          tablet: { width: "24%" },
        },
      },
    });
  });

  it("writes Spacing at the selected mobile breakpoint under styles.base", () => {
    const field = editorComponentConfigs.Text?.fields?.styles as Field;
    const { onChange } = mountField(field, EXISTING_STYLES, vi.fn(), {
      viewportWidth: 360,
    });

    // The desktop value cascades down to mobile in the panel.
    expect(input("marginTop").value).toBe("12");

    type(input("marginTop"), "20");
    pressEnter(input("marginTop"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        spacing: {
          desktop: { marginTop: "12px" },
          mobile: { marginTop: "20px" },
        },
      },
    });
  });

  it("keeps full Layout controls only on container blocks", () => {
    const textField = editorComponentConfigs.Text?.fields?.styles as Field;

    mountField(textField, EXISTING_STYLES);
    expect(container!.querySelector('[aria-label="Row"]')).toBeNull();

    const containerField = editorComponentConfigs.Container
      ?.fields?.styles as Field;

    mountField(containerField, EXISTING_STYLES);
    expect(container!.querySelector('[aria-label="Row"]')).not.toBeNull();
  });

  it("exposes base-only Decoration on the Separator after Layout, Size and Spacing", () => {
    const field = editorComponentConfigs.Separator?.fields?.styles as Field;
    const { onChange } = mountField(field, {
      base: {
        layout: { desktop: { display: "flex" }, cssId: "rule" },
        size: { desktop: { width: "50%", height: "4px" } },
        spacing: { desktop: { marginTop: "8px" } },
        decoration: { desktop: { backgroundColor: "#111111" } },
      },
    });

    expect(styleGroupKeys()).toEqual([
      "quick",
      "layout",
      "size",
      "spacing",
      "decoration",
    ]);
    expect(input("backgroundColor").value).toBe("#111111");
    expect(container!.querySelector('[aria-label="Hover"]')).toBeNull();

    type(input("backgroundColor"), "#00ff00");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        layout: { desktop: { display: "flex" }, cssId: "rule" },
        size: { desktop: { width: "50%", height: "4px" } },
        spacing: { desktop: { marginTop: "8px" } },
        decoration: { desktop: { backgroundColor: "#00ff00" } },
      },
    });
  });

  it("keeps the Button size control's block base width in the shared styles field", () => {
    const field = editorComponentConfigs.Button?.fields?.styles as Field;

    mountField(field, undefined);

    act(() => {
      input("width").focus();
    });

    expect(document.body.textContent).toContain(
      "block default (fit-content)",
    );
  });

  it("ignores legacy top-level props while the canonical shape is stored", () => {
    const field = editorComponentConfigs.Text?.fields?.styles as Field;
    mountField(field, undefined, vi.fn(), {
      selectedProps: {
        layout: { desktop: { display: "flex" }, cssId: "legacy-id" },
        size: { desktop: { width: "75%" } },
        spacing: { desktop: { paddingTop: "12px" } },
        typography: { desktop: { color: "#abcdef" } },
        decoration: { desktop: { backgroundColor: "#ff0000" } },
      },
    });

    expect(input("color").value).toBe("");
    expect(input("width").value).toBe("");
    expect(input("paddingTop").value).toBe("");
    expect(input("cssId").value).toBe("");
    expect(input("backgroundColor").value).toBe("");
  });

  it("ignores the document root's legacy decoration when no block is selected", () => {
    mountField(DecorationField, undefined, vi.fn(), {
      selectedProps: null,
      rootProps: {
        decoration: { desktop: { backgroundColor: "#101010" } },
      },
    });

    expect(input("backgroundColor").value).toBe("");
  });
});

describe("style base field availability", () => {
  const BLOCKS = [
    "Brand",
    "Button",
    "Container",
    "Copyright",
    "Form",
    "Heading",
    "Icon",
    "Image",
    "LatestPosts",
    "LinkList",
    "NavbarBlock",
    "Reviews",
    "SearchBar",
    "Separator",
    "Text",
    "TopBar",
  ];
  const LEGACY_GROUPS = [
    "layout",
    "size",
    "spacing",
    "typography",
    "decoration",
  ];

  it("exposes one styles field on every block and root", () => {
    for (const name of BLOCKS) {
      const fields = editorComponentConfigs[name]?.fields ?? {};

      expect(fields, name).toHaveProperty("styles");
    }

    expect(RootEditor.fields).toHaveProperty("styles");
    expect(Object.keys(RootEditor.fields ?? {})).toEqual(["styles"]);
    expect(Object.keys(HeaderRootEditor.fields ?? {})).toEqual([
      "styles",
      "sticky",
    ]);
  });

  it("removes the legacy top-level style field names", () => {
    const configs = [
      ...Object.values(editorComponentConfigs),
      RootEditor,
      HeaderRootEditor,
      pageEditorConfig.root,
    ];

    for (const component of configs) {
      const fields = (component?.fields ?? {}) as Record<string, unknown>;

      for (const legacyGroup of LEGACY_GROUPS) {
        expect(fields).not.toHaveProperty(legacyGroup);
      }
    }
  });

  it("keeps the Separator's base-only Decoration group before Animation", () => {
    const fields = editorComponentConfigs.Separator?.fields ?? {};
    const keys = Object.keys(fields);

    expect(fields.styles?.type).toBe("custom");
    expect(keys.indexOf("animation")).toBeGreaterThan(keys.indexOf("styles"));

    mountField(fields.styles as Field, { base: {} });

    expect(styleGroupKeys()).toEqual([
      "quick",
      "layout",
      "size",
      "spacing",
      "decoration",
    ]);
    expect(container!.querySelector('[aria-label="Hover"]')).toBeNull();
  });

  it("keeps the styles field before later region fields", () => {
    const containerKeys = Object.keys(
      editorComponentConfigs.Container?.fields ?? {},
    );

    expect(containerKeys.indexOf("styles")).toBeLessThan(
      containerKeys.indexOf("items"),
    );
  });
});

describe("Separator quick controls", () => {
  const field = editorComponentConfigs.Separator?.fields?.styles as Field;

  it("renders Width, Alignment, Color, Weight and Gap in order with the existing defaults as placeholders", () => {
    mountField(field, { base: {} });

    expect(styleGroupKeys()).toEqual([
      "quick",
      "layout",
      "size",
      "spacing",
      "decoration",
    ]);

    const quickInputs = Array.from(
      container!.querySelectorAll<HTMLInputElement>(
        '[data-style-group="quick"] input',
      ),
    );
    expect(quickInputs.map((element) => element.name)).toEqual([
      "width",
      "color",
      "weight",
      "gap",
    ]);
    expect(
      Array.from(
        container!.querySelectorAll<HTMLLabelElement>(
          '[data-style-group="quick"] label',
        ),
      ).map((element) => element.textContent?.trim()),
    ).toEqual(["Width", "Alignment", "Color", "Weight", "Gap"]);
    expect(groupInput("quick", "width").value).toBe("");
    expect(groupInput("quick", "width").placeholder).toBe("100%");
    expect(quickButton("Left").getAttribute("data-state")).toBe("on");
    expect(customAlignmentHint()).toBeNull();
    expect(groupInput("quick", "color").value).toBe("");
    expect(groupInput("quick", "color").placeholder).toBe("var(--border)");
    expect(groupInput("quick", "weight").value).toBe("");
    expect(groupInput("quick", "weight").placeholder).toBe("2px");
    expect(groupInput("quick", "gap").value).toBe("");
    expect(groupInput("quick", "gap").placeholder).toBe("0");
  });

  it("writes Width to size.width at the selected Breakpoint and preserves siblings and states", () => {
    const { onChange } = mountField(field, EXISTING_STYLES, vi.fn(), {
      viewportWidth: 768,
    });

    // The desktop width cascades down to tablet in the quick control too.
    expect(groupInput("quick", "width").value).toBe("50");

    type(groupInput("quick", "width"), "24");
    pressEnter(groupInput("quick", "width"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        size: {
          desktop: { width: "50%" },
          tablet: { width: "24%" },
        },
      },
    });
  });

  it("writes Weight to size.height, preserving width and the other breakpoints", () => {
    const styles: PuckStyles = {
      base: {
        size: {
          desktop: { width: "50%", height: "4px", maxWidth: "80%" },
          mobile: { height: "1px" },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles);

    expect(groupInput("quick", "weight").value).toBe("4");

    type(groupInput("quick", "weight"), "6");
    pressEnter(groupInput("quick", "weight"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        size: {
          desktop: { width: "50%", height: "6px", maxWidth: "80%" },
          mobile: { height: "1px" },
        },
      },
    });
  });

  it("writes Color to decoration.backgroundColor and preserves decoration siblings and states", () => {
    const styles: PuckStyles = {
      base: {
        decoration: {
          desktop: { opacity: "0.8", backgroundColor: "#111111" },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles);

    expect(groupInput("quick", "color").value).toBe("#111111");

    type(groupInput("quick", "color"), "#00ff00");

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        decoration: {
          desktop: { opacity: "0.8", backgroundColor: "#00ff00" },
        },
      },
    });
  });

  it("writes each quick control at the mobile Breakpoint without touching the wider rungs", () => {
    const styles: PuckStyles = {
      base: {
        size: { desktop: { width: "50%", height: "4px" } },
        decoration: { desktop: { backgroundColor: "#111111" } },
      },
      states: EXISTING_STYLES.states,
    };

    const { onChange: onWidth } = mountField(field, styles, vi.fn(), {
      viewportWidth: 360,
    });
    // Desktop values cascade down to mobile in the quick controls.
    expect(groupInput("quick", "width").value).toBe("50");
    expect(groupInput("quick", "weight").value).toBe("4");
    expect(groupInput("quick", "color").value).toBe("#111111");

    type(groupInput("quick", "width"), "24");
    pressEnter(groupInput("quick", "width"));
    expect(onWidth).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        size: {
          desktop: { width: "50%", height: "4px" },
          mobile: { width: "24%" },
        },
      },
    });

    const { onChange: onWeight } = mountField(field, styles, vi.fn(), {
      viewportWidth: 360,
    });
    type(groupInput("quick", "weight"), "6");
    pressEnter(groupInput("quick", "weight"));
    expect(onWeight).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        size: {
          desktop: { width: "50%", height: "4px" },
          mobile: { height: "6px" },
        },
      },
    });

    const { onChange: onColor } = mountField(field, styles, vi.fn(), {
      viewportWidth: 360,
    });
    type(groupInput("quick", "color"), "#222222");
    expect(onColor).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        decoration: {
          desktop: { backgroundColor: "#111111" },
          mobile: { backgroundColor: "#222222" },
        },
      },
    });
  });

  it("shows shared Size and Decoration edits in the quick controls and quick edits in the shared groups", () => {
    mountControlledField(field, EXISTING_STYLES);

    expect(groupInput("size", "width").value).toBe("50");
    expect(groupInput("quick", "width").value).toBe("50");
    expect(groupInput("decoration", "backgroundColor").value).toBe("#111111");
    expect(groupInput("quick", "color").value).toBe("#111111");

    type(groupInput("size", "width"), "24");
    pressEnter(groupInput("size", "width"));
    expect(groupInput("quick", "width").value).toBe("24");

    type(groupInput("decoration", "backgroundColor"), "#222222");
    expect(groupInput("quick", "color").value).toBe("#222222");

    type(groupInput("quick", "weight"), "6");
    pressEnter(groupInput("quick", "weight"));
    expect(groupInput("size", "height").value).toBe("6");

    type(groupInput("quick", "color"), "#333333");
    expect(groupInput("decoration", "backgroundColor").value).toBe("#333333");
  });

  it("resets only the current Breakpoint value", () => {
    const styles: PuckStyles = {
      base: {
        layout: { desktop: { display: "flex" }, cssId: "rule" },
        size: {
          desktop: { width: "50%", height: "4px" },
          tablet: { width: "24%", height: "6px" },
        },
        spacing: { desktop: { marginTop: "8px" } },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles, vi.fn(), {
      viewportWidth: 768,
    });

    act(() => {
      quickReset("Width").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        size: {
          desktop: { width: "50%", height: "4px" },
          tablet: { height: "6px" },
        },
      },
    });

    const { onChange: onWeight } = mountField(field, styles, vi.fn(), {
      viewportWidth: 768,
    });

    act(() => {
      quickReset("Weight").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onWeight).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        size: {
          desktop: { width: "50%", height: "4px" },
          tablet: { width: "24%" },
        },
      },
    });

    const stylesWithColor: PuckStyles = {
      base: {
        ...styles.base,
        decoration: {
          desktop: { backgroundColor: "#111111", opacity: "0.8" },
          mobile: { backgroundColor: "#222222" },
        },
      },
      states: styles.states,
    };
    const { onChange: onColor } = mountField(field, stylesWithColor, vi.fn(), {
      viewportWidth: 360,
    });

    act(() => {
      quickReset("Color").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onColor).toHaveBeenLastCalledWith({
      ...stylesWithColor,
      base: {
        ...stylesWithColor.base,
        decoration: {
          desktop: { backgroundColor: "#111111", opacity: "0.8" },
          mobile: {},
        },
      },
    });
  });

  it("shows Gap mixed for differing effective margins and edits both vertical margins at the current Breakpoint", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: {
            marginTop: "8px",
            marginBottom: "8px",
            marginLeft: "12px",
            paddingTop: "4px",
          },
          tablet: { marginTop: "20px" },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles, vi.fn(), {
      viewportWidth: 768,
    });

    expect(groupInput("quick", "gap").value).toBe("");
    expect(groupInput("quick", "gap").placeholder).toBe("Mixed");

    type(groupInput("quick", "gap"), "24");
    pressEnter(groupInput("quick", "gap"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        spacing: {
          desktop: styles.base?.spacing?.desktop,
          tablet: { marginTop: "24px", marginBottom: "24px" },
        },
      },
    });
  });

  it("resets Gap by clearing both vertical margins at the current Breakpoint", () => {
    const styles: PuckStyles = {
      base: {
        layout: { desktop: { display: "flex" }, cssId: "rule" },
        spacing: {
          desktop: { marginTop: "8px", marginBottom: "8px" },
          tablet: {
            marginTop: "20px",
            marginBottom: "20px",
            paddingTop: "4px",
          },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles, vi.fn(), {
      viewportWidth: 768,
    });

    click(quickReset("Gap"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        ...styles.base,
        spacing: {
          desktop: { marginTop: "8px", marginBottom: "8px" },
          tablet: { paddingTop: "4px" },
        },
      },
    });
  });

  it("writes Left, Center and Right as explicit horizontal margin pairs at every Breakpoint", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: {
            marginTop: "8px",
            marginLeft: "10px",
            marginRight: "20px",
            paddingLeft: "4px",
          },
          mobile: { marginTop: "12px" },
        },
      },
      states: EXISTING_STYLES.states,
    };

    const cases = [
      { button: "Left", marginLeft: "0px", marginRight: "0px" },
      { button: "Center", marginLeft: "auto", marginRight: "auto" },
      { button: "Right", marginLeft: "auto", marginRight: "0px" },
    ] as const;
    const viewports = [
      { width: 1280, key: "desktop" },
      { width: 768, key: "tablet" },
      { width: 360, key: "mobile" },
    ] as const;

    for (const alignment of cases) {
      for (const viewport of viewports) {
        const { onChange } = mountField(field, styles, vi.fn(), {
          viewportWidth: viewport.width,
        });

        click(quickButton(alignment.button));

        const spacing = styles.base?.spacing ?? {};
        expect(onChange).toHaveBeenLastCalledWith({
          ...styles,
          base: {
            spacing: {
              ...spacing,
              [viewport.key]: {
                ...(spacing[viewport.key] ?? {}),
                marginLeft: alignment.marginLeft,
                marginRight: alignment.marginRight,
              },
            },
          },
        });
      }
    }
  });

  it("inherits a wider alignment and writes explicit zero margins when Left overrides it at a narrower Breakpoint", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: { marginLeft: "auto", marginRight: "auto" },
          tablet: { paddingTop: "4px" },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles, vi.fn(), {
      viewportWidth: 768,
    });

    expect(quickButton("Center").getAttribute("data-state")).toBe("on");
    expect(quickButton("Left").getAttribute("data-state")).toBe("off");

    click(quickButton("Left"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        spacing: {
          desktop: { marginLeft: "auto", marginRight: "auto" },
          tablet: {
            marginLeft: "0px",
            marginRight: "0px",
            paddingTop: "4px",
          },
        },
      },
    });
  });

  it("resets Alignment by clearing both horizontal margins at the current Breakpoint so wider values apply", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: {
            marginLeft: "auto",
            marginRight: "auto",
            marginTop: "8px",
          },
          tablet: {
            marginLeft: "0px",
            marginRight: "0px",
            paddingTop: "4px",
          },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { getValue } = mountControlledField(field, styles, {
      viewportWidth: 768,
    });

    expect(quickButton("Left").getAttribute("data-state")).toBe("on");

    click(quickReset("Alignment"));

    expect(getValue()).toEqual({
      ...styles,
      base: {
        spacing: {
          desktop: styles.base?.spacing?.desktop,
          tablet: { paddingTop: "4px" },
        },
      },
    });
    expect(quickButton("Center").getAttribute("data-state")).toBe("on");
  });

  it("shows a custom Alignment state without rewriting margins until the author chooses", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: { marginLeft: "12px", marginRight: "auto" },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { onChange } = mountField(field, styles);

    expectNoAlignmentSelected();
    expect(customAlignmentHint()).not.toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    click(quickButton("Right"));

    expect(onChange).toHaveBeenLastCalledWith({
      ...styles,
      base: {
        spacing: {
          desktop: { marginLeft: "auto", marginRight: "0px" },
        },
      },
    });
  });

  it("reflects quick Gap and Alignment edits in Spacing and vice versa, preserving state overrides", () => {
    const styles: PuckStyles = {
      base: {
        spacing: {
          desktop: {
            marginTop: "12px",
            marginBottom: "12px",
            marginLeft: "auto",
            marginRight: "auto",
            paddingTop: "4px",
          },
        },
      },
      states: EXISTING_STYLES.states,
    };
    const { getValue } = mountControlledField(field, styles);

    expect(groupInput("spacing", "marginTop").value).toBe("12");
    expect(groupInput("spacing", "marginBottom").value).toBe("12");
    expect(groupInput("spacing", "marginLeft").value).toBe("auto");
    expect(groupInput("quick", "gap").value).toBe("12");
    expect(quickButton("Center").getAttribute("data-state")).toBe("on");

    type(groupInput("quick", "gap"), "20");
    pressEnter(groupInput("quick", "gap"));
    expect(groupInput("spacing", "marginTop").value).toBe("20");
    expect(groupInput("spacing", "marginBottom").value).toBe("20");
    expect(getValue()?.states).toEqual(EXISTING_STYLES.states);

    click(quickButton("Right"));
    expect(groupInput("spacing", "marginLeft").value).toBe("auto");
    expect(groupInput("spacing", "marginRight").value).toBe("0");

    type(groupInput("spacing", "marginTop"), "30");
    pressEnter(groupInput("spacing", "marginTop"));
    expect(groupInput("quick", "gap").value).toBe("");
    expect(groupInput("quick", "gap").placeholder).toBe("Mixed");

    type(groupInput("spacing", "marginBottom"), "30");
    pressEnter(groupInput("spacing", "marginBottom"));
    expect(groupInput("quick", "gap").value).toBe("30");

    type(groupInput("spacing", "marginLeft"), "12");
    pressEnter(groupInput("spacing", "marginLeft"));
    expect(customAlignmentHint()).not.toBeNull();
    expectNoAlignmentSelected();

    click(quickButton("Left"));
    expect(groupInput("spacing", "marginLeft").value).toBe("0");
    expect(groupInput("spacing", "marginRight").value).toBe("0");
    expect(getValue()?.states).toEqual(EXISTING_STYLES.states);
  });
});
