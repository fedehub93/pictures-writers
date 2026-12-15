// @vitest-environment happy-dom
import { useState } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RecipientFields,
  type RecipientFieldValue,
} from "@/modules/mails/conversations/ui/components/composer/recipient-fields";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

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

afterEach(() => {
  cleanup();
  vi.mocked(toast.error).mockReset();
});

function Harness({
  initial = { addresses: [], input: "" },
}: {
  initial?: RecipientFieldValue;
}) {
  const [value, setValue] = useState(initial);

  return <RecipientFields value={value} onChange={setValue} />;
}

function mount(options: { initial?: RecipientFieldValue } = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(<Harness {...options} />);
  });

  return container;
}

function input() {
  return container!.querySelector<HTMLInputElement>('input[aria-label="To"]')!;
}

function type(text: string) {
  const field = input();
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function keyDown(key: string) {
  act(() => {
    input().dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

function press(key: string, text: string) {
  type(text);
  keyDown(key);
}

function blur() {
  act(() => {
    input().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  });
}

function paste(text: string) {
  act(() => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { getData: () => text },
    });
    input().dispatchEvent(event);
  });
}

function chipAddresses() {
  return [...container!.querySelectorAll("span.min-w-0.truncate")].map(
    (chip) => chip.textContent,
  );
}

function clickRemove(address: string) {
  const button = container!.querySelector<HTMLButtonElement>(
    `button[aria-label="Remove ${address}"]`,
  )!;
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("RecipientFields", () => {
  it("shows committed addresses as removable chips with the chip style", () => {
    mount({ initial: { addresses: ["alice@example.com"], input: "" } });

    const remove = container!.querySelector<HTMLButtonElement>(
      'button[aria-label="Remove alice@example.com"]',
    );
    expect(remove).not.toBeNull();
    const chip = remove!.parentElement!;
    expect(chip.className).toContain("rounded-md");
    expect(chip.className).toContain("border");
    expect(chip.textContent).toContain("alice@example.com");

    clickRemove("alice@example.com");

    expect(chipAddresses()).toEqual([]);
  });

  it("commits valid addresses on Enter, comma, semicolon, Tab and blur", () => {
    mount();

    press("Enter", "enter@example.com");
    press(",", "comma@example.com");
    press(";", "semicolon@example.com");
    press("Tab", "tab@example.com");
    type("blur@example.com");
    blur();

    expect(chipAddresses()).toEqual([
      "enter@example.com",
      "comma@example.com",
      "semicolon@example.com",
      "tab@example.com",
      "blur@example.com",
    ]);
    expect(input().value).toBe("");
  });

  it("trims and lowercases addresses and ignores duplicates in the field", () => {
    mount();

    press("Enter", "  Alice@Example.COM  ");
    press("Enter", "ALICE@example.com");

    expect(chipAddresses()).toEqual(["alice@example.com"]);
  });

  it("keeps invalid text editable, flags it and never makes a chip", () => {
    mount();

    press("Enter", "not-an-email");

    expect(chipAddresses()).toEqual([]);
    expect(input().value).toBe("not-an-email");
    expect(input().getAttribute("aria-invalid")).toBe("true");
    expect(input().className).toContain("text-destructive");
    expect(input().className).toContain("decoration-dashed");
  });

  it("splits pasted lists into valid chips and leaves invalid text in the input", () => {
    mount();

    paste("first@example.com, second@example.com; bad-address\nthird@example.com");

    expect(chipAddresses()).toEqual([
      "first@example.com",
      "second@example.com",
      "third@example.com",
    ]);
    expect(input().value).toBe("bad-address");
    expect(input().getAttribute("aria-invalid")).toBe("true");
  });

  it("removes the last chip with Backspace only when the input is empty", () => {
    mount({
      initial: { addresses: ["one@example.com", "two@example.com"], input: "" },
    });

    keyDown("Backspace");
    expect(chipAddresses()).toEqual(["one@example.com"]);

    type("typing");
    keyDown("Backspace");
    expect(chipAddresses()).toEqual(["one@example.com"]);
  });

  it("blocks adding more than 50 addresses with a toast", () => {
    const initialAddresses = Array.from(
      { length: 49 },
      (_, index) => `recipient-${index + 1}@example.com`,
    );
    mount({
      initial: { addresses: initialAddresses, input: "" },
    });

    paste("fifty@example.com, fifty-one@example.com");

    expect(chipAddresses()).toHaveLength(50);
    expect(chipAddresses()).toContain("fifty@example.com");
    expect(chipAddresses()).not.toContain("fifty-one@example.com");
    expect(input().value).toBe("");
    expect(toast.error).toHaveBeenCalled();
  });
});
