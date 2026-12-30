// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const captured = vi.hoisted(() => ({
  onSubmit: undefined as
    | ((values: Record<string, unknown>) => Promise<unknown>)
    | undefined,
  formId: undefined as string | undefined,
  content: undefined as unknown,
  gtmEventName: undefined as string | null | undefined,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/app/(home)/_components/utils/captcha", () => ({
  getCaptchaToken: vi.fn(async () => "token"),
}));

vi.mock("@/modules/shop/products/lib/digital-download-submission", () => ({
  submitDigitalDownload: vi.fn(async () => ({
    success: true,
    message: "Controlla la tua email.",
  })),
}));

vi.mock("@/modules/forms/builder/runner/form-runner", () => ({
  FormRunner: (props: {
    formId: string;
    content: unknown;
    gtmEventName: string | null;
    onSubmitHandler: (values: Record<string, unknown>) => Promise<unknown>;
  }) => {
    captured.onSubmit = props.onSubmitHandler;
    captured.formId = props.formId;
    captured.content = props.content;
    captured.gtmEventName = props.gtmEventName;
    return <div data-testid="form-runner">form-runner</div>;
  },
}));

vi.mock("@/shared/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogClose: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { getCaptchaToken } from "@/app/(home)/_components/utils/captcha";
import { submitDigitalDownload } from "@/modules/shop/products/lib/digital-download-submission";
import {
  createProductActionContext,
  type ProductActionContext,
} from "@/modules/shop/products/lib/product-actions";

import { renderActionButtonBlock } from "../blocks/ActionButton/render";

const FORM_CONTENT = {
  id: "root",
  isContainer: true,
  type: "Root",
  properties: {
    submission: {
      onSuccess: { type: "toast", successMessage: "Grazie!" },
    },
  },
  children: [
    {
      id: "form-marker-field",
      isContainer: false,
      type: "TextField",
      properties: {
        name: "marker",
        label: "Marker",
        helperText: "",
        placeholder: "",
        inputType: "text",
        validation: {},
      },
    },
  ],
} as const;

function context(): ProductActionContext {
  return createProductActionContext({
    id: "product-root-1",
    slug: "workbook",
    categorySlug: "ebooks",
    type: "EBOOK",
    acquisitionMode: "FORM",
    form: {
      id: "form-1",
      content: FORM_CONTENT as never,
      gtmEventName: "form_submitted",
    },
    title: "Workbook gratuito",
    cover: null,
    checkoutAvailable: false,
    siteName: "Acme",
  });
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  container = null;
  root = null;
  document.body.innerHTML = "";
  captured.onSubmit = undefined;
  captured.formId = undefined;
  captured.content = undefined;
  captured.gtmEventName = undefined;
  vi.clearAllMocks();
});

function mount(editing = false) {
  const product = context();
  const puck: PuckContext = {
    renderDropZone: () => null,
    metadata: { template: { product } },
    isEditing: editing,
    dragRef: null,
  };

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(
      renderActionButtonBlock({
        action: "product.download",
        button: { variant: "primary", label: "Scarica gratis" },
        puck,
      } as never) as ReactNode,
    );
  });

  return { host: container, product };
}

describe("ActionButton download flow", () => {
  it("opens the legacy gated modal and runs the download submission with the product form", async () => {
    const { host, product } = mount();

    expect(captured.onSubmit).toBeUndefined();

    const button = host.querySelector("button");
    expect(button).not.toBeNull();

    act(() => {
      button!.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(captured.onSubmit).toBeDefined();
    expect(captured.formId).toBe("form-1");
    expect(captured.content).toMatchObject({ id: "root" });
    expect(JSON.stringify(captured.content)).toContain("form-marker-field");
    expect(JSON.stringify(captured.content)).toContain("di Acme");
    expect(product.form?.content).toMatchObject({ id: "root" });
    expect(captured.gtmEventName).toBe("form_submitted");
    expect(host.textContent).toContain("Workbook gratuito");

    const result = await captured.onSubmit!({
      email: " reader@example.com ",
      privacyConsent: true,
      nome: "Ada",
    });

    expect(getCaptchaToken).toHaveBeenCalledWith(
      undefined,
      "subscribe_product",
    );
    expect(submitDigitalDownload).toHaveBeenCalledWith({
      values: {
        email: "reader@example.com",
        privacyConsent: true,
        nome: "Ada",
        rootId: "product-root-1",
      },
      recaptchaToken: "token",
      event: {
        event: "digital_download",
        product_id: "product-root-1",
        product_slug: "workbook",
        product_name: "Workbook gratuito",
        form_id: "form-1",
        source: "product_detail_page",
      },
    });
    expect(result).toMatchObject({ success: true });
  });

  it("keeps the download action inert in the canvas", () => {
    const { host } = mount(true);
    const button = host.querySelector("button");
    expect(button).not.toBeNull();

    act(() => {
      button!.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(captured.onSubmit).toBeUndefined();
    expect(host.textContent).not.toContain("Workbook gratuito");
  });
});
