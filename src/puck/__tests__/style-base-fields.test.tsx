// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config as pageEditorConfig, editorComponentConfigs } from "../config";
import { DecorationField } from "../fields/decoration";
import { TypographyDecorationField } from "../fields/styles";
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
  } = {},
) {
  cleanup();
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

function input(name: string) {
  const element = container!.querySelector<HTMLInputElement>(
    `input[name="${name}"]`,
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

const EXISTING_STYLES: PuckStyles = {
  base: {
    spacing: { desktop: { paddingTop: "12px" } },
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
  it("reads and writes Typography under styles.base", () => {
    const { onChange } = mountField(TypographyField, EXISTING_STYLES);

    expect(input("color").value).toBe("#123456");

    type(input("color"), "#ff0000");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        spacing: EXISTING_STYLES.base?.spacing,
        typography: {
          desktop: { fontSize: "1.25rem", color: "#ff0000" },
        },
        decoration: EXISTING_STYLES.base?.decoration,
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
        spacing: EXISTING_STYLES.base?.spacing,
        typography: EXISTING_STYLES.base?.typography,
        decoration: {
          desktop: { backgroundColor: "#00ff00" },
        },
      },
      states: EXISTING_STYLES.states,
    });
  });

  it("keeps both existing group controls for blocks that expose both", () => {
    const { onChange } = mountField(
      TypographyDecorationField,
      EXISTING_STYLES,
    );

    const typographyColor = input("color");
    const decorationColor = input("backgroundColor");

    expect(typographyColor.value).toBe("#123456");
    expect(decorationColor.value).toBe("#111111");
    expect(
      typographyColor.compareDocumentPosition(decorationColor) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    type(decorationColor, "#222222");

    expect(onChange).toHaveBeenLastCalledWith({
      ...EXISTING_STYLES,
      base: {
        ...EXISTING_STYLES.base,
        decoration: {
          desktop: { backgroundColor: "#222222" },
        },
      },
    });
  });

  it("reads legacy top-level props while documents await migration", () => {
    const { onChange } = mountField(TypographyDecorationField, undefined, vi.fn(), {
      selectedProps: {
        typography: { desktop: { color: "#abcdef" } },
        decoration: { desktop: { backgroundColor: "#ff0000" } },
      },
    });

    expect(input("color").value).toBe("#abcdef");
    expect(input("backgroundColor").value).toBe("#ff0000");

    type(input("color"), "#654321");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        typography: { desktop: { color: "#654321" } },
      },
    });
  });

  it("reads the document root's legacy decoration when no block is selected", () => {
    mountField(DecorationField, undefined, vi.fn(), {
      selectedProps: null,
      rootProps: {
        decoration: { desktop: { backgroundColor: "#101010" } },
      },
    });

    expect(input("backgroundColor").value).toBe("#101010");
  });
});

describe("style base field availability", () => {
  const BOTH = [
    "Button",
    "Container",
    "Heading",
    "LatestPosts",
    "Reviews",
    "Text",
  ];
  const TYPOGRAPHY_ONLY = ["Brand", "Copyright", "Icon", "LinkList"];
  const DECORATION_ONLY = ["Image", "NavbarBlock", "SearchBar", "TopBar"];

  it("exposes one styles field on every block and root that had these groups", () => {
    for (const name of BOTH) {
      const fields = editorComponentConfigs[name]?.fields ?? {};

      expect(fields, name).toHaveProperty("styles");
      expect(fields.styles).toBe(TypographyDecorationField);
    }

    for (const name of TYPOGRAPHY_ONLY) {
      const fields = editorComponentConfigs[name]?.fields ?? {};

      expect(fields, name).toHaveProperty("styles");
      expect(fields.styles).toBe(TypographyField);
    }

    for (const name of DECORATION_ONLY) {
      const fields = editorComponentConfigs[name]?.fields ?? {};

      expect(fields, name).toHaveProperty("styles");
      expect(fields.styles).toBe(DecorationField);
    }

    expect(RootEditor.fields).toHaveProperty("styles");
    expect(RootEditor.fields?.styles).toBe(DecorationField);
  });

  it("removes the legacy top-level typography and decoration field names", () => {
    const configs = [
      ...Object.values(editorComponentConfigs),
      RootEditor,
      HeaderRootEditor,
      pageEditorConfig.root,
    ];

    for (const component of configs) {
      const fields = (component?.fields ?? {}) as Record<string, unknown>;

      expect(fields).not.toHaveProperty("typography");
      expect(fields).not.toHaveProperty("decoration");
    }
  });

  it("keeps the styles field after Spacing and before later region fields", () => {
    for (const [name, component] of Object.entries(editorComponentConfigs)) {
      const keys = Object.keys(component.fields ?? {});

      if (!keys.includes("styles")) continue;

      expect(keys.indexOf("spacing"), name).toBeLessThan(
        keys.indexOf("styles"),
      );
    }

    expect(Object.keys(RootEditor.fields ?? {})).toEqual([
      "layout",
      "size",
      "spacing",
      "styles",
    ]);
  });
});
