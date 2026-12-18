// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { editorComponentConfigs, config as pageEditorConfig } from "../config";
import { RootEditor } from "../root";
import { HeaderRootEditor } from "../root/header";
import type { LayoutValue } from "../fields/layout";
import type { PuckStyles } from "../utils/style-tree";

/**
 * The field's accordion is presentation; these tests drive the panel content
 * itself. Mocking it away keeps the assertions about the HTML tag control
 * instead of Radix's collapsed state.
 */
vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

/**
 * The HTML tag control renders with the shared panel Select, whose popover
 * cannot be driven reliably in happy-dom. This lightweight stand-in keeps the
 * trigger's id/classes and exposes each option as a clickable button so the
 * field's own onChange contract is what is asserted.
 */
vi.mock("@/shared/ui/select", async () => {
  const React = await import("react");
  const SelectContext = React.createContext<{
    value: string;
    onValueChange: (value: string) => void;
  }>({ value: "", onValueChange: () => undefined });

  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value?: string;
      onValueChange?: (value: string) => void;
      children?: React.ReactNode;
    }) => (
      <SelectContext.Provider
        value={{
          value: String(value ?? ""),
          onValueChange: (next) => onValueChange?.(next),
        }}
      >
        {children}
      </SelectContext.Provider>
    ),
    SelectContent: ({ children }: { children?: React.ReactNode }) => (
      <div data-mock-select-content>{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children?: React.ReactNode;
    }) => {
      const context = React.useContext(SelectContext);

      return (
        <button
          type="button"
          data-mock-option={value}
          onClick={() => context.onValueChange(value)}
        >
          {children}
        </button>
      );
    },
    SelectValue: () => {
      const context = React.useContext(SelectContext);

      return (
        <span data-slot="select-value">
          {context.value === "default" ? "Default" : context.value}
        </span>
      );
    },
    SelectTrigger: ({
      id,
      className,
      children,
    }: {
      id?: string;
      className?: string;
      children?: React.ReactNode;
    }) => (
      <button
        type="button"
        id={id}
        className={className}
        data-slot="select-trigger"
      >
        {children}
      </button>
    ),
    SelectGroup: ({ children }: { children?: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectLabel: ({ children }: { children?: React.ReactNode }) => (
      <span>{children}</span>
    ),
    SelectSeparator: () => null,
    SelectScrollUpButton: () => null,
    SelectScrollDownButton: () => null,
  };
});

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

function mountStylesField(
  field: Field,
  value: PuckStyles | undefined,
  onChange = vi.fn(),
  viewportWidth = 1280,
) {
  cleanup();
  currentWidth = viewportWidth;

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

function stylesFieldFor(name: keyof typeof editorComponentConfigs) {
  return editorComponentConfigs[name]?.fields?.styles as Field;
}

function storedStyles(onChange: ReturnType<typeof vi.fn>): PuckStyles {
  return onChange.mock.calls.at(-1)?.[0] as PuckStyles;
}

function storedLayout(onChange: ReturnType<typeof vi.fn>): LayoutValue {
  return storedStyles(onChange).base?.layout ?? {};
}

function htmlTagTrigger() {
  return container!.querySelector<HTMLButtonElement>("#htmlTag");
}

function htmlTagValue() {
  return htmlTagTrigger()?.querySelector('[data-slot="select-value"]')
    ?.textContent;
}

function selectOption(value: string) {
  const option = container!.querySelector<HTMLButtonElement>(
    `[data-mock-option="${value}"]`,
  );

  if (!option) throw new Error(`No HTML tag option "${value}"`);

  act(() => {
    option.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function htmlTagResetButton() {
  const label = [...container!.querySelectorAll("label")].find(
    (element) => element.textContent === "HTML tag",
  );

  return label?.parentElement?.querySelector<HTMLButtonElement>(
    "button[title='Reset to default']",
  );
}

describe("the Layout HTML tag control", () => {
  it("is available on the Container only", () => {
    for (const name of Object.keys(editorComponentConfigs)) {
      mountStylesField(stylesFieldFor(name), { base: {} });

      const hasControl = Boolean(htmlTagTrigger());

      expect(
        hasControl,
        `${name} should ${name === "Container" ? "" : "not "}expose HTML tag`,
      ).toBe(name === "Container");
    }
  });

  it("is absent from every document root", () => {
    for (const rootConfig of [
      RootEditor,
      HeaderRootEditor,
      pageEditorConfig.root,
    ]) {
      const field = rootConfig?.fields?.styles as Field;

      mountStylesField(field, { base: {} });

      expect(htmlTagTrigger()).toBeNull();
      expect(container!.textContent).not.toContain("HTML tag");
    }
  });

  it("offers Default plus the closed list of tags", () => {
    mountStylesField(stylesFieldFor("Container"), { base: {} });

    const labels = [
      ...htmlTagTrigger()!.parentElement!.querySelectorAll<HTMLButtonElement>(
        "[data-mock-option]",
      ),
    ].map((option) => option.textContent);

    expect(labels).toEqual([
      "Default",
      "div",
      "section",
      "article",
      "aside",
      "header",
      "footer",
      "main",
      "nav",
      "a",
    ]);
  });

  it("shows Default when no tag is authored", () => {
    mountStylesField(stylesFieldFor("Container"), { base: {} });

    expect(htmlTagValue()).toBe("Default");
    expect(htmlTagResetButton()).toBeNull();
  });

  it("shows Default for explicit default and unknown stored values", () => {
    mountStylesField(stylesFieldFor("Container"), {
      base: { layout: { htmlTag: "default" } },
    });

    expect(htmlTagValue()).toBe("Default");
    expect(htmlTagResetButton()).toBeNull();

    mountStylesField(stylesFieldFor("Container"), {
      base: { layout: { htmlTag: "marquee" as LayoutValue["htmlTag"] } },
    });

    expect(htmlTagValue()).toBe("Default");
    expect(htmlTagResetButton()).toBeNull();
  });

  it("shows an authored tag and resets only that value", () => {
    const styles: PuckStyles = {
      base: {
        layout: {
          desktop: { display: "flex" },
          cssId: "hero",
          htmlTag: "section",
        },
        spacing: { desktop: { marginTop: "12px" } },
      },
      states: {
        hover: {
          decoration: {
            values: { desktop: { backgroundColor: "#000000" } },
          },
        },
      },
    };
    const { onChange } = mountStylesField(stylesFieldFor("Container"), styles);

    expect(htmlTagValue()).toBe("section");
    expect(htmlTagResetButton()).not.toBeNull();

    act(() => {
      htmlTagResetButton()!.dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    const stored = storedLayout(onChange);
    expect(stored).toEqual({
      desktop: { display: "flex" },
      cssId: "hero",
    });
    expect(stored).not.toHaveProperty("htmlTag");
    // Sibling base groups and authored states survive the update.
    expect(storedStyles(onChange).base?.spacing).toEqual({
      desktop: { marginTop: "12px" },
    });
    expect(storedStyles(onChange).states).toEqual(styles.states);
  });

  it("stores an explicit tag sparsely beside cssId, not in a breakpoint", () => {
    const { onChange } = mountStylesField(
      stylesFieldFor("Container"),
      {
        base: {
          layout: {
            desktop: { display: "flex" },
            cssId: "hero",
          },
        },
      },
      vi.fn(),
      360,
    );

    selectOption("section");

    const stored = storedLayout(onChange);
    expect(stored.htmlTag).toBe("section");
    expect(stored.cssId).toBe("hero");
    expect(stored.desktop).toEqual({ display: "flex" });
    expect(stored.mobile).toBeUndefined();
    expect(stored.tablet).toBeUndefined();
  });

  it("stores the explicit div tag and removes the key for Default", () => {
    const { onChange } = mountStylesField(stylesFieldFor("Container"), {
      base: { layout: { desktop: { display: "block" }, cssId: "hero" } },
    });

    selectOption("div");
    expect(storedLayout(onChange).htmlTag).toBe("div");
    expect(storedLayout(onChange).cssId).toBe("hero");

    selectOption("default");
    const stored = storedLayout(onChange);
    expect(stored).not.toHaveProperty("htmlTag");

    // Re-mounting the updated value shows Default and no reset.
    mountStylesField(stylesFieldFor("Container"), storedStyles(onChange));
    expect(htmlTagValue()).toBe("Default");
    expect(htmlTagResetButton()).toBeNull();
  });

  it("keeps the selected tag independent of the canvas viewport", () => {
    const layout: LayoutValue = {
      desktop: { display: "flex" },
      htmlTag: "section",
    };

    mountStylesField(
      stylesFieldFor("Container"),
      { base: { layout } },
      vi.fn(),
      1280,
    );
    expect(htmlTagValue()).toBe("section");

    mountStylesField(
      stylesFieldFor("Container"),
      { base: { layout } },
      vi.fn(),
      360,
    );
    expect(htmlTagValue()).toBe("section");
  });
});
