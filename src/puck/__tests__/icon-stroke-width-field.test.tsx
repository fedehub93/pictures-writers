// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/ui/icon-picker", async () => {
  const React = await import("react");

  return {
    IconPicker: ({
      value,
      onValueChange,
    }: {
      value?: string;
      onValueChange?: (value: string) => void;
    }) =>
      React.createElement(
        "button",
        {
          type: "button",
          "data-testid": "icon-picker",
          onClick: () => onValueChange?.("heart"),
        },
        value ?? "none",
      ),
    Icon: ({
      name,
      strokeWidth,
      ...props
    }: {
      name?: string;
      strokeWidth?: number;
    } & Record<string, unknown>) =>
      React.createElement("svg", {
        "data-icon": name,
        strokeWidth,
        ...props,
      }),
  };
});

import { NavbarIcon } from "../blocks/NavbarBlock/ui/navbar-icon";
import { IconView } from "../fields/icon/ui/view/icon-view";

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

function mount(node: React.ReactNode) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(node);
  });

  return container;
}

function sliderThumb() {
  const thumb = container!.querySelector<HTMLElement>('[role="slider"]');
  if (!thumb) throw new Error("stroke width slider is missing");
  return thumb;
}

function pressOn(element: HTMLElement, key: string) {
  act(() => {
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

describe("the shared Icon stroke width control", () => {
  it("shows the slider under the picker with the effective default and stores the first move", () => {
    const onUpdate = vi.fn();
    const host = mount(
      <IconView state={{ name: "star" }} onUpdate={onUpdate} />,
    );

    expect(host.querySelector('[data-testid="icon-picker"]')?.textContent).toBe(
      "star",
    );
    expect(host.textContent).toContain("Stroke width");
    expect(host.textContent).toContain("2");

    const thumb = sliderThumb();
    expect(thumb.getAttribute("aria-valuemin")).toBe("0.5");
    expect(thumb.getAttribute("aria-valuemax")).toBe("4");
    expect(thumb.getAttribute("aria-valuenow")).toBe("2");

    pressOn(thumb, "ArrowRight");

    expect(onUpdate).toHaveBeenLastCalledWith({
      name: "star",
      strokeWidth: 2.25,
    });
  });

  it("shows the block default without writing a value until the author moves it", () => {
    const onUpdate = vi.fn();
    const host = mount(
      <IconView
        state={{ name: "star" }}
        defaultStrokeWidth={1}
        onUpdate={onUpdate}
      />,
    );

    expect(host.textContent).toContain("1");
    expect(sliderThumb().getAttribute("aria-valuenow")).toBe("1");
    expect(onUpdate).not.toHaveBeenCalled();

    pressOn(sliderThumb(), "ArrowRight");

    expect(onUpdate).toHaveBeenLastCalledWith({
      name: "star",
      strokeWidth: 1.25,
    });
  });

  it("shows an authored width and keeps it when the icon changes", () => {
    const onUpdate = vi.fn();
    mount(
      <IconView
        state={{ name: "star", strokeWidth: 1.5 }}
        onUpdate={onUpdate}
      />,
    );

    expect(sliderThumb().getAttribute("aria-valuenow")).toBe("1.5");

    const picker = container!.querySelector<HTMLButtonElement>(
      '[data-testid="icon-picker"]',
    )!;
    act(() => {
      picker.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onUpdate).toHaveBeenLastCalledWith({
      name: "heart",
      strokeWidth: 1.5,
    });
  });

  it("keeps the Navbar icon's own default and applies an authored width", () => {
    const fallbackHost = mount(<NavbarIcon icon={{ name: "star" }} />);
    expect(
      fallbackHost.querySelector("svg")?.getAttribute("stroke-width"),
    ).toBe("1");

    const authoredHost = mount(
      <NavbarIcon icon={{ name: "star", strokeWidth: 2.5 }} />,
    );
    expect(
      authoredHost.querySelector("svg")?.getAttribute("stroke-width"),
    ).toBe("2.5");
  });
});
