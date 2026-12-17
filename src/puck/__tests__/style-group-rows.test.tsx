// @vitest-environment happy-dom
import type { CustomField, Field } from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { decorationGroupField } from "../fields/decoration";
import { displayOnlyLayoutGroupField, LayoutField } from "../fields/layout";
import { sizeGroupField } from "../fields/size";
import { spacingGroupField } from "../fields/spacing";
import { createStylesField } from "../fields/styles";
import { typographyGroupField } from "../fields/typography";
import { RootEditor } from "../root";
import { HeaderRootEditor } from "../root/header";
import type { PuckStyles } from "../utils/style-tree";

/**
 * These suites deliberately keep `withAccordionField` real: the rows rendered
 * around each group are what this presentation regression covers.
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
        selectedItem: { props: {} },
      }),
  };
});

const ROW_PADDING = "var(--puck-space-4)";
const ROW_SEPARATOR_WIDTH = "var(--puck-border-width-regular)";
const ROW_SEPARATOR_COLOR = "var(--puck-color-border)";
const WRAPPER_PADDING_CANCEL = "calc(var(--puck-space-4) * -1)";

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

function mount(field: Field, value: PuckStyles = { base: {} }) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const FieldComponent = (field as CustomField<PuckStyles>).render as unknown as
    ComponentType<Record<string, unknown>>;

  act(() => {
    root!.render(
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={value}
        onChange={vi.fn()}
      />,
    );
  });

  return container;
}

function groupRows() {
  return Array.from(
    container!.querySelectorAll<HTMLElement>("[data-style-group]"),
  );
}

function expectRows(rows: HTMLElement[], keys: string[]) {
  expect(rows.map((row) => row.dataset.styleGroup)).toEqual(keys);

  for (const row of rows) {
    expect(row.style.padding).toBe(ROW_PADDING);
  }

  expect(rows[0].style.borderTop).toBe("");
  for (const row of rows.slice(1)) {
    expect(row.style.borderTopWidth).toBe(ROW_SEPARATOR_WIDTH);
    expect(row.style.borderTopStyle).toBe("solid");
    expect(row.style.borderTopColor).toBe(ROW_SEPARATOR_COLOR);
  }
}

describe("style group rows", () => {
  it("renders each style group in its own padded row with separators from the second group", () => {
    const field = createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    });

    const element = mount(field);
    const rows = groupRows();

    expectRows(rows, [
      "layout",
      "size",
      "spacing",
      "typography",
      "decoration",
    ]);
    expect(rows[0].textContent).toContain("Layout");
    expect(rows[1].textContent).toContain("Size");

    // The single custom-field wrapper is padded by Puck; the adapter cancels
    // it and reapplies the same inset per group row.
    const groupContainer = element.firstElementChild as HTMLElement;
    expect(groupContainer.style.margin).toBe(WRAPPER_PADDING_CANCEL);
  });

  it("keeps the legacy single-group field to one padded row without a separator", () => {
    mount(LayoutField, {
      base: { layout: { desktop: { display: "flex" }, cssId: "hero" } },
    });

    expectRows(groupRows(), ["layout"]);
  });

  it("renders the root styles groups with the same rows", () => {
    for (const rootConfig of [RootEditor, HeaderRootEditor]) {
      const field = rootConfig.fields?.styles as Field;

      mount(field);

      expectRows(groupRows(), ["layout", "size", "spacing", "decoration"]);
    }
  });
});
