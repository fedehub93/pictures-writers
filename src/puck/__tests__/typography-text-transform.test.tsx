// @vitest-environment happy-dom
import type {
  CustomField,
  Field,
  PuckContext,
  SlotComponent,
} from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderContainerBlock } from "@/puck/blocks/Container/render";
import { renderTextBlock } from "@/puck/blocks/Text/render";
import { config as pageEditorConfig, editorComponentConfigs } from "@/puck/config";
import { gateEditorConfig } from "@/puck/editor/text-edit-mode/text-edit-gate";
import { TypographyField } from "@/puck/fields/typography";
import { renderComponentConfigs } from "@/puck/render-config";
import {
  getTypographyStateVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import type { PuckStyles } from "@/puck/utils/style-tree";
import { BREAKPOINTS } from "@/puck/utils/breakpoints";

import {
  declarations,
  readPuckBaseRules,
  type Rule,
} from "@/puck/__tests__/helpers/css-rules";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

/**
 * The shared panel Select popover cannot be driven reliably in happy-dom. This
 * stand-in keeps the trigger and exposes each option as a clickable button so
 * the assertions stay on the field's own onChange contract.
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
          {context.value === "none" ? "None" : context.value}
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
}

afterEach(cleanup);

function mountField(
  field: Field,
  value: PuckStyles | undefined,
  options: {
    onChange?: ReturnType<typeof vi.fn>;
    viewportWidth?: number;
  } = {},
) {
  cleanup();
  panelState.currentWidth = options.viewportWidth ?? 1280;
  panelState.selectedProps = { id: "block" };

  const onChange = options.onChange ?? vi.fn();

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

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function clickControl(label: string) {
  const control = container!.querySelector<HTMLElement>(
    `[aria-label="${label}"]`,
  );

  if (!control) throw new Error(`No control labelled "${label}"`);

  click(control);
}

function textTransformTrigger() {
  return container!.querySelector<HTMLButtonElement>("#textTransform");
}

function selectTextTransform(value: string) {
  const option = container!.querySelector<HTMLButtonElement>(
    `[data-mock-option="${value}"]`,
  );

  if (!option) throw new Error(`No Text transform option "${value}"`);

  click(option);
}

function textTransformResetButton() {
  const label = [...container!.querySelectorAll("label")].find(
    (element) => element.textContent === "Text transform",
  );

  return label?.parentElement?.querySelector<HTMLButtonElement>(
    'button[title="Reset to default"]',
  );
}

const BASE_TYPOGRAPHY: PuckStyles = {
  base: {
    typography: {
      desktop: { color: "#123456", fontSize: "1.5rem" },
    },
  },
};

describe("Typography Text transform field", () => {
  it("offers None, UPPERCASE, lowercase and capitalize with a property header and reset affordance", () => {
    const { onChange } = mountField(TypographyField as Field, undefined);

    expect(container!.textContent).toContain("Text transform");
    expect(textTransformTrigger()).not.toBeNull();

    for (const option of ["None", "UPPERCASE", "lowercase", "capitalize"]) {
      expect(container!.textContent).toContain(option);
    }

    // Nothing authored: None is shown and there is nothing to reset.
    expect(
      textTransformTrigger()?.querySelector('[data-slot="select-value"]')
        ?.textContent,
    ).toBe("None");
    expect(textTransformResetButton()).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("writes the chosen keyword into the base typography at the current Breakpoint", () => {
    const { onChange } = mountField(TypographyField as Field, {
      ...BASE_TYPOGRAPHY,
      states: {
        hover: {
          typography: { values: { desktop: { color: "#000000" } } },
        },
      },
    });

    selectTextTransform("uppercase");

    expect(onChange).toHaveBeenLastCalledWith({
      ...BASE_TYPOGRAPHY,
      base: {
        typography: {
          desktop: {
            color: "#123456",
            fontSize: "1.5rem",
            textTransform: "uppercase",
          },
        },
      },
      states: {
        hover: {
          typography: { values: { desktop: { color: "#000000" } } },
        },
      },
    });
  });

  it("writes at the selected tablet Breakpoint without touching the wider rung", () => {
    const { onChange } = mountField(TypographyField as Field, BASE_TYPOGRAPHY, {
      viewportWidth: 768,
    });

    selectTextTransform("lowercase");

    expect(onChange).toHaveBeenLastCalledWith({
      base: {
        typography: {
          desktop: { color: "#123456", fontSize: "1.5rem" },
          tablet: { textTransform: "lowercase" },
        },
      },
    });
  });

  it("removes the property when None is chosen and when reset is pressed", () => {
    const authored: PuckStyles = {
      base: {
        typography: {
          desktop: {
            color: "#123456",
            textTransform: "uppercase",
          },
        },
      },
    };
    const { onChange } = mountField(TypographyField as Field, authored);

    expect(
      textTransformTrigger()?.querySelector('[data-slot="select-value"]')
        ?.textContent,
    ).toBe("uppercase");
    expect(textTransformResetButton()).not.toBeNull();

    selectTextTransform("none");

    const afterNone = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(afterNone.base?.typography?.desktop?.color).toBe("#123456");
    expect(afterNone.base?.typography?.desktop?.textTransform).toBeUndefined();

    const reset = textTransformResetButton();
    if (!reset) throw new Error("Text transform reset button is missing");

    click(reset);

    const afterReset = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(afterReset.base?.typography?.desktop?.color).toBe("#123456");
    expect(afterReset.base?.typography?.desktop?.textTransform).toBeUndefined();
  });

  it("writes and resets a sparse Hover override at the current Breakpoint", () => {
    const value: PuckStyles = {
      ...BASE_TYPOGRAPHY,
      states: {
        hover: {
          typography: {
            values: {
              desktop: { color: "#000000" },
              tablet: { textTransform: "capitalize" },
            },
          },
        },
      },
    };
    const { onChange } = mountField(TypographyField as Field, value, {
      viewportWidth: 768,
    });

    clickControl("Hover");

    // The wider Hover value cascades down to tablet.
    expect(
      textTransformTrigger()?.querySelector('[data-slot="select-value"]')
        ?.textContent,
    ).toBe("capitalize");

    selectTextTransform("uppercase");

    const afterWrite = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(afterWrite.base).toEqual(BASE_TYPOGRAPHY.base);
    expect(afterWrite.states?.hover?.typography?.values).toEqual({
      desktop: { color: "#000000" },
      tablet: { textTransform: "uppercase" },
    });

    const reset = textTransformResetButton();
    if (!reset) throw new Error("Text transform reset button is missing");

    click(reset);

    const afterReset = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(afterReset.base).toEqual(BASE_TYPOGRAPHY.base);
    expect(afterReset.states?.hover?.typography?.values).toEqual({
      desktop: { color: "#000000" },
    });
  });

  it("choosing None under Hover drops the empty state", () => {
    const value: PuckStyles = {
      ...BASE_TYPOGRAPHY,
      states: {
        hover: {
          typography: {
            values: { desktop: { textTransform: "uppercase" } },
          },
        },
      },
    };
    const { onChange } = mountField(TypographyField as Field, value);

    clickControl("Hover");
    selectTextTransform("none");

    const afterNone = onChange.mock.calls.at(-1)?.[0] as PuckStyles;
    expect(afterNone.base).toEqual(BASE_TYPOGRAPHY.base);
    expect(afterNone.states).toBeUndefined();
  });

  it("normalizes an unknown stored value to None", () => {
    mountField(TypographyField as Field, {
      base: {
        typography: {
          desktop: { textTransform: "bogus" as never },
        },
      },
    });

    expect(
      textTransformTrigger()?.querySelector('[data-slot="select-value"]')
        ?.textContent,
    ).toBe("None");
  });

  it("is available on every block that exposes Typography and absent elsewhere", () => {
    const typographyBlocks: string[] = [];

    for (const [name, config] of Object.entries(editorComponentConfigs)) {
      const field = config.fields?.styles as Field | undefined;
      if (!field) continue;

      mountField(field, { base: {} });

      const exposesTypography = Boolean(
        container!.querySelector('input[name="fontSize"]'),
      );
      if (exposesTypography) typographyBlocks.push(name);

      expect(
        Boolean(textTransformTrigger()),
        `${name} should ${exposesTypography ? "" : "not "}expose Text transform`,
      ).toBe(exposesTypography);
    }

    expect(typographyBlocks).toContain("Container");
    expect(typographyBlocks).toContain("Text");
    expect(typographyBlocks).not.toContain("Separator");
  });
});

describe("Typography Text transform variables", () => {
  it("emits --tt-<breakpoint> for authored base values and nothing when unset", () => {
    expect(
      getTypographyVars({
        desktop: { textTransform: "uppercase" },
        mobile: { textTransform: "lowercase" },
      }),
    ).toEqual({
      "--tt-d": "uppercase",
      "--tt-m": "lowercase",
    });

    expect(getTypographyVars({ desktop: {} })).toEqual({});
  });

  it("emits --tt-<state>-<breakpoint> for authored state values and nothing when unset", () => {
    expect(
      getTypographyStateVars(
        {
          desktop: { textTransform: "capitalize" },
          tablet: { textTransform: "uppercase" },
        },
        "h",
      ),
    ).toEqual({
      "--tt-h-d": "capitalize",
      "--tt-h-t": "uppercase",
    });

    expect(getTypographyStateVars({ desktop: {} }, "h")).toEqual({});
  });

  it("emits the variables on the block root only when authored", () => {
    const authored = renderToStaticMarkup(
      renderTextBlock({
        id: "text",
        puck: PUCK,
        text: "Hello world",
        styles: {
          base: {
            typography: { desktop: { textTransform: "uppercase" } },
          },
          states: {
            hover: {
              typography: {
                values: { tablet: { textTransform: "capitalize" } },
              },
            },
          },
        },
      }),
    );
    const rootTag = authored.slice(0, authored.indexOf(">") + 1);

    expect(rootTag).toContain("--tt-d:uppercase");
    expect(rootTag).toContain("--tt-h-t:capitalize");
    // The stored text is untouched: the transform is presentational.
    expect(authored).toContain("Hello world");
    expect(authored).not.toContain("HELLO WORLD");

    const unauthored = renderToStaticMarkup(
      renderTextBlock({
        id: "text",
        puck: PUCK,
        text: "Hello world",
        styles: { base: { typography: { desktop: { fontSize: "1rem" } } } },
      }),
    );
    expect(unauthored).not.toContain("--tt-");
  });

  it("renders identical markup through editor and public configs", () => {
    const styles: PuckStyles = {
      base: {
        typography: { desktop: { textTransform: "uppercase" } },
      },
      states: {
        hover: {
          typography: {
            values: { desktop: { textTransform: "capitalize" } },
          },
        },
      },
    };
    const editorRender = gateEditorConfig(pageEditorConfig).components.Text
      ?.render as unknown as (props: Record<string, unknown>) => React.ReactNode;
    const publicRender = renderComponentConfigs.Text?.render as unknown as (
      props: Record<string, unknown>,
    ) => React.ReactNode;
    const publicHtml = renderToStaticMarkup(
      publicRender({
        id: "text",
        text: "Hello",
        styles,
        puck: { ...PUCK, dragRef: null },
      }),
    );
    const editorHtml = renderToStaticMarkup(
      editorRender({
        id: "text",
        text: "Hello",
        styles,
        puck: { ...PUCK, isEditing: true, dragRef: () => undefined },
      }),
    );

    expect(editorHtml).toBe(publicHtml);
    expect(editorHtml).toContain("--tt-d:uppercase");
    expect(editorHtml).toContain("--tt-h-d:capitalize");
  });
});

describe("Typography Text transform stylesheet ladder", () => {
  const rules = readPuckBaseRules();
  const TABLET_MEDIA = `@media (max-width: ${BREAKPOINTS.tablet.maxWidth}px)`;
  const MOBILE_MEDIA = `@media (max-width: ${BREAKPOINTS.mobile.maxWidth}px)`;

  function selectorsOf(rule: Rule) {
    return rule.selector.split(",").map((part) => part.trim());
  }

  function normalize(value: string) {
    return value.replace(/\s+/g, "");
  }

  function baseRule(media: string | null) {
    return rules.find((candidate) => {
      if (candidate.media !== media) return false;
      if (!selectorsOf(candidate).includes(".puck-typo")) return false;
      return [...declarations(candidate).keys()].some(
        (property) => property.startsWith("--tt-"),
      );
    });
  }

  function hoverRule(media: string | null) {
    return rules.find(
      (candidate) =>
        candidate.media === media &&
        selectorsOf(candidate).some(
          (selector) =>
            selector.includes(".puck-typo") && selector.includes(":hover"),
        ),
    );
  }

  it("sets text-transform from the base, tablet and mobile fallback chains", () => {
    const desktop = baseRule(null);
    const tablet = baseRule(TABLET_MEDIA);
    const mobile = baseRule(MOBILE_MEDIA);

    if (!desktop || !tablet || !mobile) {
      throw new Error("Missing .puck-typo typography rule at some breakpoint");
    }

    expect(normalize(declarations(desktop).get("text-transform") ?? "")).toBe(
      "var(--tt-d)",
    );
    expect(normalize(declarations(tablet).get("text-transform") ?? "")).toBe(
      "var(--tt-t,var(--tt-d))",
    );
    expect(normalize(declarations(mobile).get("text-transform") ?? "")).toBe(
      "var(--tt-m,var(--tt-t,var(--tt-d)))",
    );
  });

  it("resets every breakpoint and hover variable locally to initial", () => {
    const desktop = declarations(baseRule(null)!);
    const tablet = declarations(baseRule(TABLET_MEDIA)!);
    const mobile = declarations(baseRule(MOBILE_MEDIA)!);

    expect(desktop.get("--tt-d")).toBe("initial");
    expect(tablet.get("--tt-t")).toBe("initial");
    expect(mobile.get("--tt-m")).toBe("initial");

    for (const suffix of ["d", "t", "m"]) {
      expect(desktop.get(`--tt-h-${suffix}`)).toBe("initial");
    }
  });

  it("sets text-transform in the hover rules with the state-first fallback chain", () => {
    const desktop = hoverRule(null);
    const tablet = hoverRule(TABLET_MEDIA);
    const mobile = hoverRule(MOBILE_MEDIA);

    if (!desktop || !tablet || !mobile) {
      throw new Error("Missing typography hover rule at some breakpoint");
    }

    expect(normalize(declarations(desktop).get("text-transform") ?? "")).toBe(
      "var(--tt-h-d,var(--tt-d))",
    );
    expect(normalize(declarations(tablet).get("text-transform") ?? "")).toBe(
      "var(--tt-h-t,var(--tt-h-d,var(--tt-t,var(--tt-d))))",
    );
    expect(normalize(declarations(mobile).get("text-transform") ?? "")).toBe(
      "var(--tt-h-m,var(--tt-h-t,var(--tt-h-d,var(--tt-m,var(--tt-t,var(--tt-d))))))",
    );
  });

  it("never adds text-transform to the transition lists", () => {
    const transitionRules = rules.filter((rule) =>
      declarations(rule).has("transition-property"),
    );
    const candidates = transitionRules.filter((rule) =>
      selectorsOf(rule).some((selector) => selector.includes(".puck-typo")),
    );

    expect(candidates.length).toBeGreaterThan(0);

    for (const rule of candidates) {
      expect(declarations(rule).get("transition-property")).not.toContain(
        "text-transform",
      );
    }
  });

  it("inherits from an ancestor when the child authors no transform", () => {
    const ChildTextSlot: SlotComponent = (props) => (
      <div {...(props as Record<string, unknown>)}>
        {renderTextBlock({
          id: "child",
          puck: PUCK,
          text: "Child",
          styles: { base: { typography: { desktop: { fontSize: "1rem" } } } },
        })}
      </div>
    );

    const html = renderToStaticMarkup(
      renderContainerBlock({
        id: "container",
        items: ChildTextSlot,
        styles: {
          base: { typography: { desktop: { textTransform: "uppercase" } } },
        },
        puck: PUCK,
      }),
    );

    expect(html).toContain("--tt-d:uppercase");
    expect(html.match(/--tt-/g)).toHaveLength(1);
    expect(html).toContain("puck-typo");
  });
});
