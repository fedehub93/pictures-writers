// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const modalState = vi.hoisted(() => ({
  isOpen: true,
  type: "selectMedia" as string | null,
  data: {} as { mediaType?: string },
  onClose: vi.fn(),
  onCallback: vi.fn(),
}));

const mediaQuery = vi.hoisted(() => ({
  calls: [] as Array<Record<string, unknown>>,
  result: {
    data: undefined as
      | { pages: Array<{ items: unknown[] }> }
      | undefined,
    fetchNextPage: vi.fn(async () => undefined),
    hasNextPage: false,
    isFetchingNextPage: false,
    status: "success" as "pending" | "error" | "success",
  },
}));

vi.mock("@/app/(admin)/_hooks/use-modal-store", () => ({
  useModal: () => modalState,
}));

vi.mock("@/modules/media/hooks/use-media-infinite-query", () => ({
  useMediaInfiniteQuery: (props: Record<string, unknown>) => {
    mediaQuery.calls.push(props);
    return mediaQuery.result;
  },
}));

vi.mock("usehooks-ts", () => ({
  useDebounceValue: (value: unknown) => [value, () => undefined],
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src?: string; alt?: string }) => (
    <img src={src} alt={alt ?? ""} />
  ),
}));

import { MediaType } from "@/generated/prisma";
import type { MediaLibraryItem } from "@/modules/media/lib/media-library";

import { SelectMediaModal } from "../../app/(admin)/_components/modals/select-media-modal";

const PHOTO: MediaLibraryItem = {
  id: "media-photo",
  name: "Cover photo",
  type: MediaType.IMAGE,
  altText: "A cover",
  revision: 1,
  metadata: { width: 1200, height: 800 },
  archivedAt: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  key: "default/media-photo/1/original",
  url: "/media/default/media-photo/1/original?mt=token",
  size: 512,
  mimeType: "image/jpeg",
  checksum: "checksum",
  storageDriver: "local",
};

const DOCUMENT: MediaLibraryItem = {
  ...PHOTO,
  id: "media-document",
  name: "Guide PDF",
  type: MediaType.FILE,
  altText: null,
  url: "/media/default/media-document/1/original",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mount() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(<SelectMediaModal />);
  });

  return container;
}

function unmount() {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
}

beforeEach(() => {
  modalState.isOpen = true;
  modalState.type = "selectMedia";
  modalState.data = {};
  modalState.onClose.mockReset();
  modalState.onCallback.mockReset();

  mediaQuery.calls.length = 0;
  mediaQuery.result = {
    data: { pages: [{ items: [PHOTO] }] },
    fetchNextPage: vi.fn(async () => undefined),
    hasNextPage: false,
    isFetchingNextPage: false,
    status: "success",
  };
});

afterEach(() => {
  unmount();
});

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

describe("SelectMediaModal", () => {
  it("passes the image restriction from the modal data to the listing query", () => {
    modalState.data = { mediaType: MediaType.IMAGE };

    mount();

    expect(mediaQuery.calls.at(-1)).toEqual(
      expect.objectContaining({
        enabled: true,
        search: "",
        type: MediaType.IMAGE,
      }),
    );
  });

  it("keeps the listing unrestricted for callers without a restriction", () => {
    mount();

    expect(mediaQuery.calls.at(-1)).toEqual(
      expect.objectContaining({
        enabled: true,
        search: "",
        type: undefined,
      }),
    );
  });

  it("ignores an unknown restriction value in the modal data", () => {
    modalState.data = { mediaType: "NOT_A_TYPE" };

    mount();

    expect(mediaQuery.calls.at(-1)).toEqual(
      expect.objectContaining({ type: undefined }),
    );
  });

  it("keeps the search input controlled and updates the listing query", () => {
    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[aria-label="Search Media"]',
    );
    expect(input).not.toBeNull();
    expect(input!.value).toBe("");

    typeInto(input!, "cover");

    expect(input!.value).toBe("cover");
    expect(mediaQuery.calls.at(-1)).toEqual(
      expect.objectContaining({ search: "cover" }),
    );
  });

  it("renders Media cards as accessible buttons and closes after selecting", () => {
    mediaQuery.result = {
      ...mediaQuery.result,
      data: { pages: [{ items: [PHOTO, DOCUMENT] }] },
    };

    mount();

    const photo = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Select Cover photo"]',
    );
    const documentCard = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Select Guide PDF"]',
    );

    expect(photo).not.toBeNull();
    expect(photo!.tagName).toBe("BUTTON");
    expect(photo!.getAttribute("type")).toBe("button");
    expect(documentCard).not.toBeNull();
    expect(documentCard!.tagName).toBe("BUTTON");

    act(() => {
      photo!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(modalState.onCallback).toHaveBeenCalledTimes(1);
    expect(modalState.onCallback).toHaveBeenCalledWith(PHOTO);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps Load More and asks for the next page", () => {
    const fetchNextPage = vi.fn(async () => undefined);
    mediaQuery.result = {
      ...mediaQuery.result,
      fetchNextPage,
      hasNextPage: true,
    };

    mount();

    const loadMore = findButton("Load More");
    expect(loadMore).toBeDefined();
    expect(loadMore?.hasAttribute("disabled")).toBe(false);

    act(() => {
      loadMore!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it("shows a loading state while the listing is pending", () => {
    mediaQuery.result = {
      ...mediaQuery.result,
      data: undefined,
      status: "pending",
    };

    mount();

    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      "Loading Media...",
    );
    expect(document.querySelector('button[aria-label^="Select "]')).toBeNull();
  });

  it("shows an empty state when no Media match", () => {
    mediaQuery.result = {
      ...mediaQuery.result,
      data: { pages: [{ items: [] }] },
    };

    mount();

    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      "No Media found",
    );
    expect(findButton("Load More")).toBeUndefined();
  });

  it("keeps the dialog open with an error state when the listing fails", () => {
    mediaQuery.result = {
      ...mediaQuery.result,
      data: undefined,
      status: "error",
    };

    mount();

    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "Something went wrong",
    );
  });

  it("keeps the loaded cards and Load More when loading more fails", () => {
    mediaQuery.result = {
      ...mediaQuery.result,
      data: { pages: [{ items: [PHOTO] }] },
      hasNextPage: true,
      status: "error",
    };

    mount();

    expect(
      document.querySelector('button[aria-label="Select Cover photo"]'),
    ).not.toBeNull();
    expect(findButton("Load More")).toBeDefined();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "Something went wrong",
    );
  });
});
