// @vitest-environment happy-dom
import { useState } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  emptyRecipientFields,
  type RecipientFieldsValue,
} from "@/modules/mails/conversations/lib/recipient-address";
import { RecipientFields } from "@/modules/mails/conversations/ui/components/composer/recipient-fields";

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
  initial = emptyRecipientFields(),
}: {
  initial?: RecipientFieldsValue;
}) {
  const [value, setValue] = useState(initial);

  return <RecipientFields value={value} onChange={setValue} />;
}

function mount(options: { initial?: RecipientFieldsValue } = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(<Harness {...options} />);
  });

  return container;
}

function getInput(label: "To" | "Cc" | "Bcc") {
  return container!.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`,
  )!;
}

function type(label: "To" | "Cc" | "Bcc", text: string) {
  const field = getInput(label);
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function keyDown(label: "To" | "Cc" | "Bcc", key: string) {
  act(() => {
    getInput(label).dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

function press(label: "To" | "Cc" | "Bcc", key: string, text: string) {
  type(label, text);
  keyDown(label, key);
}

function blur(label: "To" | "Cc" | "Bcc") {
  act(() => {
    getInput(label).dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  });
}

function paste(label: "To" | "Cc" | "Bcc", text: string) {
  act(() => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { getData: () => text },
    });
    getInput(label).dispatchEvent(event);
  });
}

function chipAddresses(field: "to" | "cc" | "bcc" = "to") {
  return [
    ...container!.querySelectorAll(
      `[data-recipient-field="${field}"] span.min-w-0.truncate`,
    ),
  ].map((chip) => chip.textContent);
}

function clickRemove(address: string) {
  const button = container!.querySelector<HTMLButtonElement>(
    `button[aria-label="Remove ${address}"]`,
  )!;
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function revealButton(label: "Cc" | "Bcc") {
  return [
    ...container!.querySelectorAll<HTMLButtonElement>("button"),
  ].find((button) => button.textContent === label);
}

function clickReveal(label: "Cc" | "Bcc") {
  const button = revealButton(label)!;
  expect(button).not.toBeNull();
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("RecipientFields", () => {
  it("shows committed addresses as removable chips with the chip style", () => {
    const initial = emptyRecipientFields();
    initial.to = { addresses: ["alice@example.com"], input: "" };
    mount({ initial });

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

    press("To", "Enter", "enter@example.com");
    press("To", ",", "comma@example.com");
    press("To", ";", "semicolon@example.com");
    press("To", "Tab", "tab@example.com");
    type("To", "blur@example.com");
    blur("To");

    expect(chipAddresses()).toEqual([
      "enter@example.com",
      "comma@example.com",
      "semicolon@example.com",
      "tab@example.com",
      "blur@example.com",
    ]);
    expect(getInput("To").value).toBe("");
  });

  it("trims and lowercases addresses and ignores duplicates in the field", () => {
    mount();

    press("To", "Enter", "  Alice@Example.COM  ");
    press("To", "Enter", "ALICE@example.com");

    expect(chipAddresses()).toEqual(["alice@example.com"]);
  });

  it("keeps invalid text editable, flags it and never makes a chip", () => {
    mount();

    press("To", "Enter", "not-an-email");

    expect(chipAddresses()).toEqual([]);
    expect(getInput("To").value).toBe("not-an-email");
    expect(getInput("To").getAttribute("aria-invalid")).toBe("true");
    expect(getInput("To").className).toContain("text-destructive");
    expect(getInput("To").className).toContain("decoration-dashed");
  });

  it("splits pasted lists into valid chips and leaves invalid text in the input", () => {
    mount();

    paste(
      "To",
      "first@example.com, second@example.com; bad-address\nthird@example.com",
    );

    expect(chipAddresses()).toEqual([
      "first@example.com",
      "second@example.com",
      "third@example.com",
    ]);
    expect(getInput("To").value).toBe("bad-address");
    expect(getInput("To").getAttribute("aria-invalid")).toBe("true");
  });

  it("removes the last chip with Backspace only when the input is empty", () => {
    const initial = emptyRecipientFields();
    initial.to = {
      addresses: ["one@example.com", "two@example.com"],
      input: "",
    };
    mount({ initial });

    keyDown("To", "Backspace");
    expect(chipAddresses()).toEqual(["one@example.com"]);

    type("To", "typing");
    keyDown("To", "Backspace");
    expect(chipAddresses()).toEqual(["one@example.com"]);
  });

  it("blocks adding more than 50 addresses to a field with a toast", () => {
    const addresses = Array.from(
      { length: 49 },
      (_, index) => `recipient-${index + 1}@example.com`,
    );
    const initial = emptyRecipientFields();
    initial.to = { addresses, input: "" };
    mount({ initial });

    paste("To", "fifty@example.com, fifty-one@example.com");

    expect(chipAddresses()).toHaveLength(50);
    expect(chipAddresses()).toContain("fifty@example.com");
    expect(chipAddresses()).not.toContain("fifty-one@example.com");
    expect(getInput("To").value).toBe("");
    expect(toast.error).toHaveBeenCalledWith(
      "You can add at most 50 recipients to To",
    );
  });

  it("hides Cc and Bcc behind reveal controls on the To row", () => {
    mount();

    expect(getInput("Cc")).toBeNull();
    expect(getInput("Bcc")).toBeNull();
    expect(revealButton("Cc")).toBeDefined();
    expect(revealButton("Bcc")).toBeDefined();

    clickReveal("Cc");

    expect(getInput("Cc")).not.toBeNull();
    expect(getInput("Bcc")).toBeNull();
    expect(revealButton("Cc")).toBeUndefined();
    expect(revealButton("Bcc")).toBeDefined();

    clickReveal("Bcc");

    expect(getInput("Cc")).not.toBeNull();
    expect(getInput("Bcc")).not.toBeNull();
    expect(revealButton("Cc")).toBeUndefined();
    expect(revealButton("Bcc")).toBeUndefined();

    // Revealed rows stay visible while editing; there is no hide control.
    press("Cc", "Enter", "copy@example.com");
    expect(chipAddresses("cc")).toEqual(["copy@example.com"]);
    expect(getInput("Cc")).not.toBeNull();
    expect(getInput("Bcc")).not.toBeNull();
  });

  it("uses the same chip editing, validation and removal in Cc and Bcc", () => {
    mount();
    clickReveal("Cc");
    clickReveal("Bcc");

    press("Cc", "Enter", "  Copy@Example.com ");
    press("Bcc", "Enter", "hidden@example.com");
    type("Cc", "not-an-email");
    keyDown("Cc", "Enter");

    expect(chipAddresses("cc")).toEqual(["copy@example.com"]);
    expect(chipAddresses("bcc")).toEqual(["hidden@example.com"]);
    expect(getInput("Cc").value).toBe("not-an-email");
    expect(getInput("Cc").getAttribute("aria-invalid")).toBe("true");
    expect(getInput("Cc").className).toContain("decoration-dashed");

    clickRemove("hidden@example.com");
    expect(chipAddresses("bcc")).toEqual([]);

    keyDown("Cc", "Backspace");
    expect(getInput("Cc").value).toBe("not-an-email");
    type("Cc", "");
    keyDown("Cc", "Backspace");
    expect(chipAddresses("cc")).toEqual([]);
  });

  it("rejects an address already present in another field with a toast", () => {
    mount();
    press("To", "Enter", "alice@example.com");
    clickReveal("Cc");

    press("Cc", "Enter", "ALICE@example.com");

    expect(chipAddresses("cc")).toEqual([]);
    expect(chipAddresses("to")).toEqual(["alice@example.com"]);
    expect(getInput("Cc").value).toBe("");
    expect(toast.error).toHaveBeenCalledWith(
      "alice@example.com is already added to To",
    );

    clickReveal("Bcc");
    press("Bcc", "Enter", "alice@example.com");

    expect(chipAddresses("bcc")).toEqual([]);
    expect(toast.error).toHaveBeenCalledWith(
      "alice@example.com is already added to To",
    );
  });

  it("enforces the 100-recipient total across all three fields", () => {
    const initial = emptyRecipientFields();
    initial.to = {
      addresses: Array.from(
        { length: 50 },
        (_, index) => `to-${index + 1}@example.com`,
      ),
      input: "",
    };
    initial.cc = {
      addresses: Array.from(
        { length: 50 },
        (_, index) => `cc-${index + 1}@example.com`,
      ),
      input: "",
    };
    mount({ initial });

    clickReveal("Bcc");
    press("Bcc", "Enter", "overflow@example.com");

    expect(chipAddresses("to")).toHaveLength(50);
    expect(chipAddresses("cc")).toHaveLength(50);
    expect(chipAddresses("bcc")).toEqual([]);
    expect(toast.error).toHaveBeenCalledWith(
      "You can add at most 100 recipients in total",
    );
  });
});
