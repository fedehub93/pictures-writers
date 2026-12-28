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

const upload = vi.hoisted(() => ({
  post: vi.fn(),
}));

const permissions = vi.hoisted(() => ({
  canCreate: true,
}));

const invalidation = vi.hoisted(() => ({
  invalidateLibrary: vi.fn(async () => undefined),
}));

vi.mock("@/app/(admin)/_hooks/use-modal-store", () => ({
  useModal: () => modalState,
}));

vi.mock("axios", () => ({
  default: {
    post: (...args: unknown[]) => upload.post(...args),
    isAxiosError: (error: unknown) =>
      Boolean(
        error &&
          typeof error === "object" &&
          "isAxiosError" in error &&
          (error as { isAxiosError?: unknown }).isAxiosError,
      ),
  },
}));

vi.mock("@/modules/media/hooks/use-media-invalidation", () => ({
  useMediaInvalidation: () => ({
    invalidateLibrary: invalidation.invalidateLibrary,
  }),
}));

vi.mock("@/shared/providers/authorization-provider", () => ({
  usePermission: () => permissions.canCreate,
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

const UPLOADED: MediaLibraryItem = {
  ...PHOTO,
  id: "media-uploaded",
  name: "lake.png",
  altText: null,
  url: "/media/default/media-uploaded/1/original?mt=token",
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

  upload.post.mockReset();
  permissions.canCreate = true;
  invalidation.invalidateLibrary.mockClear();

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

async function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", {
    value: [file],
    configurable: true,
  });

  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function dropFile(target: Element, file: File) {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", {
    value: { files: [file], dropEffect: "none" },
  });

  await act(async () => {
    target.dispatchEvent(event);
  });
}

function imageFile(name = "lake.png") {
  return new File(["image-bytes"], name, { type: "image/png" });
}

describe("SelectMediaModal", () => {
  it("keeps the dialog fixed to the viewport so it stays centred", () => {
    mount();

    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    const classes = dialog.className.split(/\s+/);

    expect(classes).toContain("fixed");
    expect(classes).not.toContain("relative");
  });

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

  it("uploads a chosen image through the media endpoint and selects the returned Media", async () => {
    upload.post.mockResolvedValueOnce({ data: UPLOADED });

    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    );
    expect(input).not.toBeNull();
    expect(input!.getAttribute("accept")).toBe("image/*");

    await chooseFile(input!, imageFile());

    expect(upload.post).toHaveBeenCalledTimes(1);
    const [url, body, config] = upload.post.mock.calls[0] as [
      string,
      FormData,
      { headers?: Record<string, string> },
    ];
    expect(url).toBe("/api/media");
    expect(body).toBeInstanceOf(FormData);
    expect((body.get("file") as File).name).toBe("lake.png");
    expect(body.get("name")).toBe("lake.png");
    expect(body.get("altText")).toBeNull();
    expect(body.get("folderId")).toBeNull();
    expect(config.headers?.["Content-Type"]).toBe("multipart/form-data");

    expect(invalidation.invalidateLibrary).toHaveBeenCalledTimes(1);
    expect(modalState.onCallback).toHaveBeenCalledTimes(1);
    expect(modalState.onCallback).toHaveBeenCalledWith(UPLOADED);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });

  it("selects the existing Media when the upload is a duplicate", async () => {
    upload.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { code: "DUPLICATE_MEDIA", duplicate: true, media: PHOTO },
      },
    });

    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    await chooseFile(input, imageFile());

    expect(invalidation.invalidateLibrary).toHaveBeenCalledTimes(1);
    expect(modalState.onCallback).toHaveBeenCalledWith(PHOTO);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog open with the server message on upload failure and allows a retry", async () => {
    upload.post
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 422,
          data: { error: "The file is too large." },
        },
      })
      .mockResolvedValueOnce({ data: UPLOADED });

    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    await chooseFile(input, imageFile());

    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(modalState.onClose).not.toHaveBeenCalled();
    expect(modalState.onCallback).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "The file is too large.",
    );

    await chooseFile(input, imageFile("lake-retry.png"));

    expect(upload.post).toHaveBeenCalledTimes(2);
    expect(modalState.onCallback).toHaveBeenCalledWith(UPLOADED);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });

  it("shows a plain-text server message on upload failure", async () => {
    upload.post.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 500, data: "Internal Error" },
    });

    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    await chooseFile(input, imageFile());

    expect(modalState.onClose).not.toHaveBeenCalled();
    expect(modalState.onCallback).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "Internal Error",
    );
  });

  it("uploads an image dropped on the dialog and selects it", async () => {
    upload.post.mockResolvedValueOnce({ data: UPLOADED });

    mount();

    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await dropFile(dialog, imageFile("dropped.png"));

    expect(upload.post).toHaveBeenCalledTimes(1);
    expect(modalState.onCallback).toHaveBeenCalledWith(UPLOADED);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });

  it("hides the upload controls and ignores drops without create permission", async () => {
    permissions.canCreate = false;

    mount();

    expect(findButton("Upload image")).toBeUndefined();
    expect(document.querySelector('input[type="file"]')).toBeNull();

    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await dropFile(dialog, imageFile());

    expect(upload.post).not.toHaveBeenCalled();
  });

  it("disables the upload controls while a file is uploading", async () => {
    let resolveUpload: (value: { data: MediaLibraryItem }) => void = () => {
      undefined;
    };
    upload.post.mockReturnValueOnce(
      new Promise<{ data: MediaLibraryItem }>((resolve) => {
        resolveUpload = resolve;
      }),
    );

    mount();

    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    await chooseFile(input, imageFile());

    const button = findButton("Uploading...");
    expect(button).toBeDefined();
    expect(button!.hasAttribute("disabled")).toBe(true);
    expect(input.hasAttribute("disabled")).toBe(true);
    expect(modalState.onCallback).not.toHaveBeenCalled();

    await act(async () => {
      resolveUpload({ data: UPLOADED });
    });

    expect(modalState.onCallback).toHaveBeenCalledWith(UPLOADED);
    expect(modalState.onClose).toHaveBeenCalledTimes(1);
  });
});
