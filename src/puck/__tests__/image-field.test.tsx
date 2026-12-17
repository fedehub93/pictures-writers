// @vitest-environment happy-dom
import type { CustomField } from "@puckeditor/core";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const modal = vi.hoisted(() => ({
  onOpen: vi.fn(),
}));

vi.mock("@/app/(admin)/_hooks/use-modal-store", () => ({
  useModal: () => modal,
}));

vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

import { MediaType } from "@/generated/prisma";
import type { MediaLibraryItem } from "@/modules/media/lib/media-library";

import { ImageField, type ImageProps } from "../fields/image";

const field = ImageField as CustomField<ImageProps | undefined>;

const PICKED: MediaLibraryItem = {
  id: "media-picked",
  name: "Mountain lake",
  type: MediaType.IMAGE,
  altText: "Mountain lake at dawn",
  revision: 1,
  metadata: {
    width: 1600,
    height: 900,
    blurDataURL: "data:image/webp;base64,abc",
  },
  archivedAt: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  key: "default/media-picked/1/original",
  url: "/media/default/media-picked/1/original?mt=token",
  size: 2048,
  mimeType: "image/jpeg",
  checksum: "checksum",
  storageDriver: "local",
};

const PLAIN: MediaLibraryItem = {
  ...PICKED,
  id: "media-plain",
  name: "Plain image",
  altText: null,
  metadata: null,
  url: "/media/default/media-plain/1/original?mt=token",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function unmount() {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
}

afterEach(unmount);

beforeEach(() => {
  modal.onOpen.mockReset();
});

function Harness({
  initial,
  onChange,
}: {
  initial?: ImageProps;
  onChange?: (value: ImageProps) => void;
}) {
  const [value, setValue] = useState<ImageProps | undefined>(initial);

  return field.render({
    field,
    name: "image",
    id: "image",
    value,
    onChange: (next) => {
      const normalized = next ?? {};
      setValue(normalized);
      onChange?.(normalized);
    },
  });
}

function mount(initial?: ImageProps, onChange?: (value: ImageProps) => void) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(<Harness initial={initial} onChange={onChange} />);
  });

  return container;
}

function latest(onChange: ReturnType<typeof vi.fn>) {
  return onChange.mock.calls.at(-1)?.[0] as ImageProps;
}

async function click(element: Element | undefined | null) {
  expect(element).toBeDefined();

  await act(async () => {
    element!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function findButton(text: string, scope: ParentNode = document) {
  return Array.from(scope.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  );
}

function typeInto(input: HTMLInputElement, text: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function chooseThroughModal(
  media: MediaLibraryItem,
  onChange: ReturnType<typeof vi.fn>,
) {
  expect(modal.onOpen).toHaveBeenCalledTimes(1);
  const [modalType, callback, data] = modal.onOpen.mock.calls[0] as [
    string,
    (picked: MediaLibraryItem) => void,
    unknown,
  ];

  expect(modalType).toBe("selectMedia");
  expect(data).toEqual({ mediaType: MediaType.IMAGE });

  act(() => {
    callback(media);
  });

  return latest(onChange);
}

describe("Image field", () => {
  it("shows the placeholder, primary media action and existing controls", () => {
    const view = mount();

    expect(view.textContent).toContain("No image selected");
    expect(findButton("Choose from Media", view)).toBeDefined();
    expect(findButton("Use URL", view)).toBeDefined();
    expect(findButton("Remove", view)).toBeDefined();
    expect(view.querySelector("#alt")).not.toBeNull();
    expect(view.querySelector("#href")).not.toBeNull();
    expect(view.textContent).toContain("Alt text");
    expect(view.textContent).toContain("Link (opzionale)");
    expect(view.textContent).toContain("Object fit");
    expect(view.textContent).toContain("Loading (SEO)");
  });

  it("previews the current picture and offers Change image", () => {
    const view = mount({
      src: "/media/default/existing/1/original?mt=token",
      alt: "Existing picture",
    });

    const preview = view.querySelector<HTMLImageElement>("img");
    expect(preview?.getAttribute("src")).toBe(
      "/media/default/existing/1/original?mt=token",
    );
    expect(preview?.getAttribute("alt")).toBe("Existing picture");
    expect(findButton("Change image", view)).toBeDefined();
    expect(findButton("Choose from Media", view)).toBeUndefined();
    expect(view.textContent).not.toContain("No image selected");
  });

  it("writes src and the snapshot and fills an empty Alt text from the Media", async () => {
    const onChange = vi.fn();
    const view = mount(
      { alt: "", href: "/about/", loading: "eager" },
      onChange,
    );

    await click(findButton("Choose from Media", view));

    const next = chooseThroughModal(PICKED, onChange);

    expect(next).toEqual({
      src: PICKED.url,
      alt: "Mountain lake at dawn",
      href: "/about/",
      loading: "eager",
      width: 1600,
      height: 900,
      blurDataURL: "data:image/webp;base64,abc",
    });
  });

  it("never overwrites a non-empty Alt text", async () => {
    const onChange = vi.fn();
    const view = mount({ alt: "Author alt" }, onChange);

    await click(findButton("Choose from Media", view));

    const next = chooseThroughModal(PICKED, onChange);

    expect(next.alt).toBe("Author alt");
    expect(next.src).toBe(PICKED.url);
  });

  it("replaces the snapshot and clears fields the new Media lacks", async () => {
    const onChange = vi.fn();
    const view = mount(
      {
        src: "/media/default/old/1/original?mt=old",
        width: 400,
        height: 300,
        blurDataURL: "data:image/webp;base64,old",
      },
      onChange,
    );

    await click(findButton("Change image", view));

    const next = chooseThroughModal(PLAIN, onChange);

    expect(next).toEqual({ src: PLAIN.url });
    expect(next).not.toHaveProperty("width");
    expect(next).not.toHaveProperty("height");
    expect(next).not.toHaveProperty("blurDataURL");
    expect(next).not.toHaveProperty("alt");
  });

  it("clears the snapshot when choosing Use URL and editing the URL by hand", async () => {
    const onChange = vi.fn();
    const view = mount(
      {
        src: "/media/default/old/1/original?mt=old",
        width: 400,
        height: 300,
        blurDataURL: "data:image/webp;base64,old",
      },
      onChange,
    );

    await click(findButton("Use URL", view));

    expect(onChange).toHaveBeenLastCalledWith({
      src: "/media/default/old/1/original?mt=old",
    });

    const input = view.querySelector<HTMLInputElement>("#src");
    expect(input).not.toBeNull();

    typeInto(input!, "https://example.com/photo.jpg");

    expect(onChange).toHaveBeenLastCalledWith({
      src: "https://example.com/photo.jpg",
    });
  });

  it("removes the image and snapshot while keeping the other props", async () => {
    const onChange = vi.fn();
    const view = mount(
      {
        src: "/media/default/old/1/original?mt=old",
        alt: "Keep me",
        href: "/about/",
        objectFit: "contain",
        loading: "eager",
        width: 400,
        height: 300,
        blurDataURL: "data:image/webp;base64,old",
      },
      onChange,
    );

    await click(findButton("Remove", view));

    expect(latest(onChange)).toEqual({
      alt: "Keep me",
      href: "/about/",
      objectFit: "contain",
      loading: "eager",
    });
    expect(view.textContent).toContain("No image selected");
  });

  it("resets the image and its snapshot from the header affordance", async () => {
    const onChange = vi.fn();
    const view = mount(
      {
        src: "/media/default/old/1/original?mt=old",
        width: 400,
        height: 300,
        blurDataURL: "data:image/webp;base64,old",
      },
      onChange,
    );

    const reset = view.querySelector<HTMLButtonElement>(
      'button[title="Reset to default"]',
    );

    expect(reset).not.toBeNull();

    await click(reset);

    expect(latest(onChange)).toEqual({});
  });

  it("resets Alt text without touching the image or snapshot", async () => {
    const onChange = vi.fn();
    const view = mount(
      {
        src: "/media/default/old/1/original?mt=old",
        alt: "Clear me",
        width: 400,
        height: 300,
        blurDataURL: "data:image/webp;base64,old",
      },
      onChange,
    );

    const altHeader = view
      .querySelector<HTMLLabelElement>('label[for="alt"]')
      ?.closest("div");
    const resetAlt = altHeader?.querySelector<HTMLButtonElement>(
      'button[title="Reset to default"]',
    );

    await click(resetAlt);

    expect(latest(onChange)).toEqual({
      src: "/media/default/old/1/original?mt=old",
      width: 400,
      height: 300,
      blurDataURL: "data:image/webp;base64,old",
    });
  });
});
