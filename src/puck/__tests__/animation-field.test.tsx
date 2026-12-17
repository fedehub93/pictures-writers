// @vitest-environment happy-dom
import type { CustomField } from "@puckeditor/core";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AnimationField } from "../fields/animation";
import type { AnimationValue } from "../utils/animation";
import { editorComponentConfigs } from "../config";
import { useEditorStore } from "../editor/store/use-editor-store";

const panelState: {
  selectedProps: Record<string, unknown> | null;
  listeners: Set<() => void>;
} = {
  selectedProps: { id: "block" },
  listeners: new Set(),
};

function selectBlock(blockId: string | null) {
  panelState.selectedProps = blockId ? { id: blockId } : null;
  for (const listener of panelState.listeners) listener();
}

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();
  const { useSyncExternalStore } = await import("react");

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) => {
      const read = () =>
        selector({
          appState: {
            ui: { viewports: { current: { width: 1280 } } },
            data: { root: { props: {} } },
          },
          selectedItem: panelState.selectedProps
            ? { props: panelState.selectedProps }
            : null,
        });

      return useSyncExternalStore(
        (listener) => {
          panelState.listeners.add(listener);
          return () => panelState.listeners.delete(listener);
        },
        read,
        read,
      );
    },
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
  panelState.selectedProps = { id: "block" };
  useEditorStore.getState().clearStyleStatePreview();
}

afterEach(cleanup);

function AnimationHarness({
  initialValue,
  onValueChange,
}: {
  initialValue?: AnimationValue;
  onValueChange?: (value: AnimationValue | undefined) => void;
}) {
  const [value, setValue] = useState<AnimationValue | undefined>(initialValue);
  const field = AnimationField as CustomField<AnimationValue | undefined>;

  return field.render({
    field,
    name: "animation",
    id: "animation",
    value,
    onChange: (next) => {
      setValue(next);
      onValueChange?.(next);
    },
  });
}

function mount(ui: React.ReactNode) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(ui);
  });

  return container!;
}

async function click(element: Element | null | undefined) {
  expect(element).toBeDefined();

  await act(async () => {
    element!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function accordionTrigger() {
  return Array.from(container!.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) => button.textContent?.includes("Animations"),
  );
}

function dialog() {
  return document.querySelector<HTMLElement>('[role="dialog"]');
}

function tile(label: string) {
  return Array.from(
    dialog()!.querySelectorAll<HTMLButtonElement>("[data-animation-preset]"),
  ).find((button) => button.textContent?.trim() === label);
}

async function openAccordion() {
  const trigger = accordionTrigger();
  if (trigger?.getAttribute("aria-expanded") !== "true") {
    await click(trigger);
  }
}

async function openSelector() {
  await openAccordion();
  const opener = container!.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
  await click(opener);
  expect(dialog()).not.toBeNull();
}

function whenControl() {
  return container!.querySelector<HTMLElement>("#animation-trigger");
}

function triggerOption(label: string) {
  return container!.querySelector<HTMLElement>(`[aria-label="${label}"]`);
}

function previewButton() {
  return Array.from(
    container!.querySelectorAll<HTMLButtonElement>("button"),
  ).find((button) => button.textContent?.includes("Preview on hover"));
}

describe("the Animations field", () => {
  it("declares the field on the Icon block after the style groups", () => {
    const fields = editorComponentConfigs.Icon?.fields ?? {};
    const keys = Object.keys(fields);

    expect(fields.animation?.type).toBe("custom");
    expect(keys.indexOf("animation")).toBeGreaterThan(keys.indexOf("styles"));
  });

  it("renders one closed accordion with a None summary by default", () => {
    mount(<AnimationHarness />);

    const trigger = accordionTrigger();
    expect(trigger).toBeDefined();
    expect(trigger!.getAttribute("aria-expanded")).toBe("false");
    expect(trigger!.getAttribute("data-accordion-field")).toBe("animations");
    expect(container!.textContent).toContain("Animations");
    expect(container!.querySelector("[data-animation-summary]")?.textContent).toContain(
      "None",
    );
    expect(container!.querySelector(".puck-anim-bounce")).toBeNull();
  });

  it("shows the selected preset and a base-loop preview dot in the summary", () => {
    mount(<AnimationHarness initialValue={{ preset: "bounce" }} />);

    const summary = container!.querySelector("[data-animation-summary]")!;
    expect(summary.textContent).toContain("Bounce");
    const dot = summary.querySelector(".puck-anim-bounce");
    expect(dot).not.toBeNull();
    expect(dot!.classList.contains("puck-anim-hover")).toBe(false);
  });

  it("keeps the summary preview dot on the base loop when the trigger is hover", () => {
    mount(
      <AnimationHarness
        initialValue={{ preset: "float", trigger: "hover" }}
      />,
    );

    const summary = container!.querySelector("[data-animation-summary]")!;
    const dot = summary.querySelector(".puck-anim-float");
    expect(dot).not.toBeNull();
    expect(dot!.classList.contains("puck-anim-hover")).toBe(false);
  });

  it("opens the sidebar dialog with None plus the eight live preview tiles", async () => {
    mount(<AnimationHarness />);

    await openSelector();

    const scope = dialog()!;
    expect(scope.textContent).toContain("Animations");
    expect(scope.textContent).toContain(
      "Choose an animation preset for this block.",
    );

    const tiles = Array.from(
      scope.querySelectorAll<HTMLButtonElement>("[data-animation-preset]"),
    );
    expect(tiles).toHaveLength(9);
    expect(tiles.map((button) => button.textContent?.trim())).toEqual([
      "None",
      "Bounce",
      "Pulse",
      "Float",
      "Spin",
      "Shake",
      "Wobble",
      "Swing",
      "Heartbeat",
    ]);

    const none = tiles[0]!;
    expect(none.getAttribute("aria-pressed")).toBe("true");
    expect(none.querySelector("[class*='puck-anim-']")).toBeNull();

    for (const tile of tiles.slice(1)) {
      expect(tile.tagName).toBe("BUTTON");
      expect(tile.getAttribute("aria-pressed")).toBe("false");
      const id = tile.dataset.animationPreset!;
      const dot = tile.querySelector(`.puck-anim-${id}`);
      expect(dot, `${id} preview dot`).not.toBeNull();
      expect(dot!.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("marks the stored preset tile as selected for assistive technology", async () => {
    mount(<AnimationHarness initialValue={{ preset: "spin" }} />);

    await openSelector();

    expect(tile("Spin")?.getAttribute("aria-pressed")).toBe("true");
    expect(tile("None")?.getAttribute("aria-pressed")).toBe("false");
    expect(tile("Bounce")?.getAttribute("aria-pressed")).toBe("false");
  });

  it("applies a preset immediately, closes, and replaces it on another pick", async () => {
    const onValueChange = vi.fn();
    mount(<AnimationHarness onValueChange={onValueChange} />);

    await openSelector();
    await click(tile("Bounce"));

    expect(onValueChange).toHaveBeenLastCalledWith({ preset: "bounce" });
    expect(dialog()).toBeNull();
    expect(
      container!.querySelector("[data-animation-summary]")?.textContent,
    ).toContain("Bounce");
    expect(container!.querySelector(".puck-anim-bounce")).not.toBeNull();

    await openSelector();
    expect(tile("Bounce")?.getAttribute("aria-pressed")).toBe("true");
    await click(tile("Pulse"));

    expect(onValueChange).toHaveBeenLastCalledWith({ preset: "pulse" });
    expect(dialog()).toBeNull();
    expect(
      container!.querySelector("[data-animation-summary]")?.textContent,
    ).toContain("Pulse");
    expect(container!.querySelector(".puck-anim-bounce")).toBeNull();
    expect(container!.querySelector(".puck-anim-pulse")).not.toBeNull();
  });

  it("removes the whole animation prop when None is picked", async () => {
    const onValueChange = vi.fn();
    mount(
      <AnimationHarness
        initialValue={{ preset: "wobble", trigger: "hover" }}
        onValueChange={onValueChange}
      />,
    );

    await openSelector();
    await click(tile("None"));

    expect(onValueChange).toHaveBeenLastCalledWith(undefined);
    expect(dialog()).toBeNull();
    expect(
      container!.querySelector("[data-animation-summary]")?.textContent,
    ).toContain("None");
    expect(container!.querySelector(".puck-anim-wobble")).toBeNull();
  });

  it("keeps the hover trigger sparse when replacing a hover preset", async () => {
    const onValueChange = vi.fn();
    mount(
      <AnimationHarness
        initialValue={{ preset: "swing", trigger: "hover" }}
        onValueChange={onValueChange}
      />,
    );

    await openSelector();
    await click(tile("Heartbeat"));

    expect(onValueChange).toHaveBeenLastCalledWith({
      preset: "heartbeat",
      trigger: "hover",
    });
  });

  it("shows the When control only when a preset is selected and defaults to Always", async () => {
    mount(<AnimationHarness />);
    await openAccordion();

    expect(whenControl()).toBeNull();
    expect(triggerOption("Always")).toBeNull();
    expect(triggerOption("On hover")).toBeNull();

    mount(<AnimationHarness initialValue={{ preset: "bounce" }} />);
    await openAccordion();

    expect(whenControl()).not.toBeNull();
    expect(container!.textContent).toContain("When");
    expect(triggerOption("Always")?.getAttribute("data-state")).toBe("on");
    expect(triggerOption("On hover")?.getAttribute("data-state")).toBe("off");
    expect(previewButton()).toBeUndefined();
  });

  it("stores On hover sparsely and removes the trigger when switching back to Always", async () => {
    const onValueChange = vi.fn();
    mount(
      <AnimationHarness
        initialValue={{ preset: "bounce" }}
        onValueChange={onValueChange}
      />,
    );
    await openAccordion();

    await click(triggerOption("On hover"));

    expect(onValueChange).toHaveBeenLastCalledWith({
      preset: "bounce",
      trigger: "hover",
    });
    expect(triggerOption("On hover")?.getAttribute("data-state")).toBe("on");
    expect(previewButton()).toBeDefined();

    await click(previewButton());
    expect(useEditorStore.getState().styleStatePreview).toMatchObject({
      blockId: "block",
      groups: { animation: "hover" },
    });

    await click(triggerOption("Always"));

    const lastValue = onValueChange.mock.calls.at(-1)?.[0] as
      | AnimationValue
      | undefined;
    expect(lastValue).toEqual({ preset: "bounce" });
    expect("trigger" in (lastValue as AnimationValue)).toBe(false);
    expect(triggerOption("Always")?.getAttribute("data-state")).toBe("on");
    expect(previewButton()).toBeUndefined();
    expect(useEditorStore.getState().styleStatePreview).toEqual({
      blockId: null,
      groups: {},
    });
  });

  it("shows and toggles the hover preview control only for an On hover preset", async () => {
    mount(
      <AnimationHarness
        initialValue={{ preset: "float", trigger: "hover" }}
      />,
    );
    await openAccordion();

    const control = previewButton();
    expect(control).toBeDefined();
    expect(control!.getAttribute("aria-pressed")).toBe("false");

    await click(control);

    expect(useEditorStore.getState().styleStatePreview).toMatchObject({
      blockId: "block",
      groups: { animation: "hover" },
    });
    expect(previewButton()?.getAttribute("aria-pressed")).toBe("true");

    await click(previewButton());

    expect(useEditorStore.getState().styleStatePreview).toEqual({
      blockId: null,
      groups: {},
    });
    expect(previewButton()?.getAttribute("aria-pressed")).toBe("false");
  });

  it("clears the hover preview on selection change and unmount", async () => {
    mount(
      <AnimationHarness
        initialValue={{ preset: "float", trigger: "hover" }}
      />,
    );
    await openAccordion();

    await click(previewButton());
    expect(useEditorStore.getState().styleStatePreview).toMatchObject({
      blockId: "block",
      groups: { animation: "hover" },
    });

    act(() => {
      selectBlock("other-block");
    });

    expect(useEditorStore.getState().styleStatePreview).toEqual({
      blockId: null,
      groups: {},
    });
    expect(previewButton()?.getAttribute("aria-pressed")).toBe("false");

    await click(previewButton());
    expect(useEditorStore.getState().styleStatePreview).toMatchObject({
      blockId: "other-block",
      groups: { animation: "hover" },
    });

    act(() => {
      root?.unmount();
    });
    root = null;

    expect(useEditorStore.getState().styleStatePreview).toEqual({
      blockId: null,
      groups: {},
    });
  });
});
