// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateData: [] as unknown[],
  updateMutateAsync: vi.fn(async (values: { puckData: unknown }) => {
    mocks.updateData.push(values.puckData);
    return { id: "version-1", rootId: "root-1", version: 1, status: "CHANGED" };
  }),
  toastWarning: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

const PUCK_STATE = {
  appState: {
    data: {
      root: {},
      content: [
        {
          type: "Text",
          props: { id: "text-1", text: "<p>Read {{ post.titl }}</p>" },
        },
      ],
    },
  },
};

vi.mock("@puckeditor/core", () => ({
  createUsePuck: () => (selector: (state: typeof PUCK_STATE) => unknown) =>
    selector(PUCK_STATE),
}));

vi.mock("@/trpc/client", () => ({
  useTRPC: () => ({
    pageTemplates: {
      update: { mutationOptions: (options: unknown) => ({ kind: "update", options }) },
      publish: { mutationOptions: (options: unknown) => ({ kind: "publish", options }) },
      unpublish: { mutationOptions: (options: unknown) => ({ kind: "unpublish", options }) },
    },
  }),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: { kind?: string }) => ({
    mutateAsync:
      options.kind === "update"
        ? mocks.updateMutateAsync
        : vi.fn(async () => ({
            id: "version-1",
            version: 1,
            status: "PUBLISHED",
          })),
    mutate: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    warning: mocks.toastWarning,
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

vi.mock("@/shared/providers/authorization-provider", () => ({
  usePermission: () => true,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/page-templates/root-1",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

import { TemplateHeaderActions } from "../template-header-actions";
import { PuckMetadataProvider } from "@/puck/metadata-context";

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
  mocks.updateData.length = 0;
});

describe("TemplateHeaderActions save-time token warning", () => {
  it("warns naming unrecognized tokens without blocking the save", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(
        <PuckMetadataProvider
          value={{
            dynamicValues: {
              sources: [
                {
                  key: "post.title",
                  label: "Title",
                  group: "Post",
                  category: "text",
                  preview: "The Shining",
                },
              ],
            },
          }}
        >
          <TemplateHeaderActions
            template={{
              rootId: "root-1",
              name: "Post template",
              pageType: "POST_DETAIL",
              version: { id: "version-1", version: 1, status: "CHANGED" },
            }}
            sampleOptions={[]}
            selectedSampleId={null}
          />
        </PuckMetadataProvider>,
      );
    });

    const save = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Save",
    );
    expect(save).toBeDefined();

    await act(async () => {
      save!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);
    const warning = mocks.toastWarning.mock.calls[0]?.[0] as string;
    expect(warning).toContain("{{ post.titl }}");
    expect(warning).toContain("literal");
    expect(mocks.updateMutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.updateData[0]).toEqual(PUCK_STATE.appState.data);
  });
});
