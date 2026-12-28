// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, type ComponentType, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { editorComponentConfigs } from "../config";
import { AnimationField } from "../fields/animation";
import { decorationGroupField } from "../fields/decoration";
import { displayOnlyLayoutGroupField } from "../fields/layout";
import { sizeGroupField } from "../fields/size";
import { spacingGroupField } from "../fields/spacing";
import { createStylesField } from "../fields/styles";
import { typographyGroupField } from "../fields/typography";
import { RootEditor } from "../root";
import { AccordionCoordinator } from "../utils/accordion-coordinator";
import { withAccordionField } from "../utils/with-accordion-field";
import { withContentField } from "../utils/with-content-field";
import type { PuckStyles } from "../utils/style-tree";

/**
 * These tests keep `withAccordionField` real so the actual Radix accordions
 * drive the exclusive open/close behavior of the shared `styles` field.
 */
vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector({
        appState: {
          ui: { viewports: { current: { width: 1280 } } },
        },
        data: { root: { props: {} } },
        selectedItem: { props: { id: "block" } },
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

function fieldComponent(field: Field) {
  return (field as CustomField<PuckStyles>).render as unknown as ComponentType<
    Record<string, unknown>
  >;
}

function mount(
  field: Field,
  options: {
    value?: PuckStyles;
    id?: string;
    panelKey?: string;
    extra?: (field: Field) => ReactNode;
  } = {},
) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const FieldComponent = fieldComponent(field);
  const renderPanel = (
    id = options.id ?? "styles",
    panelKey = options.panelKey ?? "block",
  ) =>
    root!.render(
      <AccordionCoordinator panelKey={panelKey}>
        <FieldComponent
          field={field}
          name="styles"
          id={id}
          value={options.value ?? { base: {} }}
          onChange={vi.fn()}
        />
        {options.extra?.(field)}
      </AccordionCoordinator>,
    );

  act(() => {
    renderPanel();
  });

  return {
    rerender: (id: string, panelKey?: string) =>
      act(() => {
        renderPanel(id, panelKey);
      }),
  };
}

function groupRow(key: string) {
  const row = container!.querySelector<HTMLElement>(
    `[data-style-group="${key}"]`,
  );
  if (!row) throw new Error(`No style group "${key}"`);
  return row;
}

function triggerFor(label: string) {
  const trigger = Array.from(
    container!.querySelectorAll<HTMLButtonElement>("button"),
  ).find((button) => button.textContent?.trim() === label);
  if (!trigger) throw new Error(`No accordion trigger "${label}"`);
  return trigger;
}

function isOpen(label: string) {
  return triggerFor(label).getAttribute("aria-expanded") === "true";
}

function click(label: string) {
  act(() => {
    triggerFor(label).dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

function triggerByField(accordionValue: string) {
  const trigger = container!.querySelector<HTMLButtonElement>(
    `[data-accordion-field="${accordionValue}"]`,
  );
  if (!trigger) throw new Error(`No accordion field "${accordionValue}"`);
  return trigger;
}

function clickField(accordionValue: string) {
  act(() => {
    triggerByField(accordionValue).dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

function isFieldOpen(accordionValue: string) {
  return triggerByField(accordionValue).getAttribute("aria-expanded") === "true";
}

function expectOpenState(states: Record<string, boolean>) {
  for (const [label, open] of Object.entries(states)) {
    expect(isOpen(label), label).toBe(open);
  }
}

const CONTENT_LABEL = "Content";

function fullStylesField() {
  return createStylesField({
    layout: displayOnlyLayoutGroupField,
    size: sizeGroupField,
    spacing: spacingGroupField,
    typography: typographyGroupField,
    decoration: decorationGroupField,
  });
}

function contentField(): Field {
  return withContentField({
    label: CONTENT_LABEL,
    icon: null,
    render: () => <div data-testid="content-body">content</div>,
  }) as unknown as Field;
}

function mountWithContent(field = fullStylesField()) {
  const content = contentField();
  const ContentComponent = fieldComponent(content);

  return mount(field, {
    extra: () => (
      <ContentComponent
        field={content}
        name="content"
        id="content"
        value={{}}
        onChange={vi.fn()}
      />
    ),
  });
}

describe("exclusive style-group accordions", () => {
  it("mounts an accordion's content as its own component only while open", () => {
    const renderContent = vi.fn(() => <div data-testid="lazy-body" />);
    const lazyField = withAccordionField(
      "Lazy",
      null,
      renderContent,
    ) as unknown as Field;

    mount(lazyField);

    expect(renderContent).not.toHaveBeenCalled();
    expect(container!.querySelector('[data-testid="lazy-body"]')).toBeNull();

    click("Lazy");

    expect(renderContent).toHaveBeenCalled();
    expect(container!.querySelector('[data-testid="lazy-body"]')).not.toBeNull();
  });

  it("starts every style group closed while the content accordion keeps its default open", () => {
    mountWithContent();

    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: false,
      Typography: false,
      Decoration: false,
      [CONTENT_LABEL]: true,
    });
  });

  it("keeps at most one style group open and closes the open one when clicked again", () => {
    mountWithContent();

    click("Size");
    expectOpenState({
      Layout: false,
      Size: true,
      Spacing: false,
      Typography: false,
      Decoration: false,
    });

    click("Spacing");
    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: true,
      Typography: false,
      Decoration: false,
    });

    click("Spacing");
    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: false,
      Typography: false,
      Decoration: false,
    });
  });

  it("keeps at most one accordion open across the whole panel", () => {
    mountWithContent();

    click("Size");
    expectOpenState({ Size: true, [CONTENT_LABEL]: false });

    click(CONTENT_LABEL);
    expectOpenState({ Size: false, [CONTENT_LABEL]: true });

    click(CONTENT_LABEL);
    expectOpenState({ Size: false, [CONTENT_LABEL]: false });

    click("Size");
    click("Decoration");
    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: false,
      Typography: false,
      Decoration: true,
      [CONTENT_LABEL]: false,
    });

    expect(container!.querySelector('[data-testid="content-body"]')).toBeNull();
  });

  it("excludes the content accordion and Animations from each other", () => {
    const content = contentField();
    const animation = AnimationField as unknown as Field;
    const ContentComponent = fieldComponent(content);
    const AnimationComponent = fieldComponent(animation);

    mount(fullStylesField(), {
      extra: () => (
        <>
          <ContentComponent
            field={content}
            name="content"
            id="content"
            value={{}}
            onChange={vi.fn()}
          />
          <AnimationComponent
            field={animation}
            name="animation"
            id="animation"
            value={undefined}
            onChange={vi.fn()}
          />
        </>
      ),
    });

    expect(isFieldOpen("animations")).toBe(false);
    expectOpenState({ [CONTENT_LABEL]: true });

    clickField("animations");
    expect(isFieldOpen("animations")).toBe(true);
    expectOpenState({ [CONTENT_LABEL]: false });

    click(CONTENT_LABEL);
    expect(isFieldOpen("animations")).toBe(false);
    expectOpenState({ [CONTENT_LABEL]: true });

    click("Size");
    expect(isFieldOpen("animations")).toBe(false);
    expectOpenState({ Size: true, [CONTENT_LABEL]: false });
  });

  it("starts closed again after the selected block or root changes", () => {
    const { rerender } = mountWithContent();

    click("Size");
    expectOpenState({ Size: true, [CONTENT_LABEL]: false });

    rerender("styles_other-block", "other-block");
    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: false,
      Typography: false,
      Decoration: false,
    });
  });

  it("applies the same exclusive behavior to the document root styles field", () => {
    const field = RootEditor.fields?.styles as Field;
    mount(field);

    expectOpenState({
      Layout: false,
      Size: false,
      Spacing: false,
      Decoration: false,
    });

    click("Layout");
    expectOpenState({ Layout: true, Size: false, Spacing: false, Decoration: false });

    click("Spacing");
    expectOpenState({ Layout: false, Size: false, Spacing: true, Decoration: false });

    click("Spacing");
    expectOpenState({ Layout: false, Size: false, Spacing: false, Decoration: false });
  });

  it("opens the Separator quick accordion first by default and keeps it in the exclusive set", () => {
    const field = editorComponentConfigs.Separator?.fields?.styles as Field;
    const { rerender } = mount(field);

    expectOpenState({
      Separator: true,
      Layout: false,
      Size: false,
      Spacing: false,
      Decoration: false,
    });

    const rows = Array.from(
      container!.querySelectorAll<HTMLElement>("[data-style-group]"),
    );
    expect(rows.map((row) => row.dataset.styleGroup)).toEqual([
      "quick",
      "layout",
      "size",
      "spacing",
      "decoration",
    ]);
    for (const row of rows) {
      expect(row.style.padding).toBe("var(--puck-space-4)");
    }
    expect(rows[0].style.borderTop).toBe("");
    expect(rows[1].style.borderTopStyle).toBe("solid");
    expect(triggerFor("Separator").querySelector("svg")).not.toBeNull();

    click("Size");
    expectOpenState({
      Separator: false,
      Layout: false,
      Size: true,
      Spacing: false,
      Decoration: false,
    });
    expect(
      container!.querySelector('[data-style-group="quick"] input[name="width"]'),
    ).toBeNull();

    // Changing the selected block while another group is open resets the
    // panel to the defaults: the quick accordion open again.
    rerender("styles_other-block", "other-block");
    expectOpenState({
      Separator: true,
      Layout: false,
      Size: false,
      Spacing: false,
      Decoration: false,
    });
  });

  it("preserves the ticket 08 row presentation while groups are controlled", () => {
    mountWithContent();

    const rows = Array.from(
      container!.querySelectorAll<HTMLElement>("[data-style-group]"),
    );
    expect(rows.map((row) => row.dataset.styleGroup)).toEqual([
      "layout",
      "size",
      "spacing",
      "typography",
      "decoration",
    ]);
    for (const row of rows) {
      expect(row.style.padding).toBe("var(--puck-space-4)");
    }
    expect(rows[0].style.borderTop).toBe("");
    expect(rows[1].style.borderTopStyle).toBe("solid");
    expect(groupRow("decoration").style.borderTopStyle).toBe("solid");
  });
});
