// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkout = vi.hoisted(() => ({
  submit: vi.fn(async () => true),
}));
const toastError = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/shared/ui/icon-picker", () => ({
  Icon: ({
    name,
    className,
    strokeWidth,
    "aria-hidden": ariaHidden,
  }: {
    name?: string;
    className?: string;
    strokeWidth?: number;
    "aria-hidden"?: boolean | "true" | "false";
  }) => (
    <svg
      data-icon={name}
      data-testid="action-button-icon"
      className={className}
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
    />
  ),
}));

vi.mock("@/modules/shop/products/lib/product-checkout", () => ({
  PRODUCT_CHECKOUT_ERROR_MESSAGE: "Qualcosa è andato storto!",
  submitProductCheckout: checkout.submit,
}));

vi.mock("react-hot-toast", () => ({
  default: { error: toastError },
}));

import { ProductAcquisitionMode, ProductType } from "@/generated/prisma";
import {
  PRODUCT_ACTION_ACQUISITION_MODES,
  PRODUCT_ACTION_CATALOG,
  PRODUCT_ACTION_KEYS,
  PRODUCT_ACTION_TYPES,
  createProductActionContext,
  getProductActionEntry,
  resolveProductAction,
  type ProductActionContext,
} from "@/modules/shop/products/lib/product-actions";
import { BLOCK_DEFAULT_PROPS } from "../blocks/defaults";
import { ACTION_BUTTON_DEFAULT_PROPS } from "../blocks/ActionButton/defaults";
import { renderActionButtonBlock } from "../blocks/ActionButton/render";
import { config as pageEditorConfig } from "../config";
import { getTemplateEditorConfig } from "../template/editor-config";

const FORM_CONTENT = {
  id: "root",
  isContainer: true,
  type: "Root",
  properties: {
    submission: {
      onSuccess: { type: "toast", successMessage: "Grazie!" },
    },
  },
  children: [],
} as const;

function context(
  overrides: Partial<ProductActionContext> = {},
): ProductActionContext {
  return {
    ...createProductActionContext({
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
      cover: { url: "/media/cover.jpg", altText: "Copertina" },
      checkoutAvailable: true,
      siteName: "Acme",
    }),
    ...overrides,
  };
}

function metadata(product: ProductActionContext | null = context()) {
  return product ? { template: { product } } : {};
}

function blockProps(
  overrides: {
    action?: string;
    button?: Record<string, unknown>;
    styles?: Record<string, unknown>;
    animation?: Record<string, unknown>;
  } = {},
) {
  return {
    action: "product.download",
    button: { variant: "primary" as const, label: "Scarica" },
    ...overrides,
  };
}

function renderBlock(
  props: Record<string, unknown>,
  options: {
    editing?: boolean;
    product?: ProductActionContext | null;
    metadataOverride?: Record<string, unknown>;
  } = {},
) {
  const puck: PuckContext = {
    renderDropZone: () => null,
    metadata: options.metadataOverride ?? metadata(options.product),
    isEditing: options.editing ?? false,
    dragRef: null,
  };

  return renderToStaticMarkup(
    renderActionButtonBlock({
      ...props,
      puck,
    } as never),
  );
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
});

beforeEach(() => {
  checkout.submit.mockClear();
  toastError.mockClear();
});

function mount(node: ReactNode) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
  return container;
}

function puckFor(
  product: ProductActionContext | null,
  editing = false,
): PuckContext {
  return {
    renderDropZone: () => null,
    metadata: metadata(product),
    isEditing: editing,
    dragRef: null,
  };
}

describe("ActionButton palette and fields", () => {
  it("is offered in the PRODUCT_DETAIL template palette only", () => {
    const productDetail = getTemplateEditorConfig("PRODUCT_DETAIL");

    expect(productDetail.components.ActionButton).toBeDefined();
    expect(productDetail.categories?.actions?.components).toEqual([
      "Button",
      "ActionButton",
    ]);

    for (const pageType of [
      "POST_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.ActionButton, pageType).toBeUndefined();
      for (const category of Object.values(config.categories ?? {})) {
        expect(category.components, pageType).not.toContain("ActionButton");
      }
    }

    expect(pageEditorConfig.components.ActionButton).toBeUndefined();
    for (const category of Object.values(pageEditorConfig.categories ?? {})) {
      expect(category.components).not.toContain("ActionButton");
    }
  });

  it("reuses the Button's visual fields, styles and animation and exposes no link target", () => {
    const productDetail = getTemplateEditorConfig("PRODUCT_DETAIL");
    const actionButton = productDetail.components.ActionButton;

    expect(Object.keys(actionButton.fields ?? {})).toEqual([
      "action",
      "button",
      "styles",
      "animation",
    ]);
    expect(actionButton.defaultProps).toBe(BLOCK_DEFAULT_PROPS.ActionButton);
    expect(actionButton.defaultProps).toBe(ACTION_BUTTON_DEFAULT_PROPS);
    expect(ACTION_BUTTON_DEFAULT_PROPS.action).toBe("product.checkout");
    expect(ACTION_BUTTON_DEFAULT_PROPS.button?.variant).toBe("primary");
    expect(ACTION_BUTTON_DEFAULT_PROPS.button?.label).toBeUndefined();

    const actionMarkup = renderBlock(blockProps(), { product: context() });
    expect(actionMarkup).toContain("<button");
    expect(actionMarkup).toContain("puck-button");
    expect(actionMarkup).toContain("puck-button-primary");
    expect(actionMarkup).toContain("puck-button-box");
    expect(actionMarkup).toContain(">Scarica</button>");
    expect(actionMarkup).not.toContain("href=");
  });

  it("keeps the normal Button block's fields and behavior unchanged", () => {
    const productDetail = getTemplateEditorConfig("PRODUCT_DETAIL");

    expect(Object.keys(pageEditorConfig.components.Button.fields ?? {})).toEqual([
      "button",
      "styles",
      "animation",
    ]);
    expect(
      Object.keys(productDetail.components.Button.fields ?? {}),
    ).toEqual(["button", "styles", "animation"]);
    expect(productDetail.components.Button.defaultProps).toBe(
      BLOCK_DEFAULT_PROPS.Button,
    );
    expect(pageEditorConfig.components.Button.defaultProps).toBe(
      BLOCK_DEFAULT_PROPS.Button,
    );
    expect(BLOCK_DEFAULT_PROPS.Button).toBeDefined();
    expect(
      (BLOCK_DEFAULT_PROPS.Button as { button?: { link?: unknown } }).button
        ?.link,
    ).toBeDefined();
  });

  it("applies the authored Button styles, animation, CSS id and icon", () => {
    const markup = renderBlock(
      blockProps({
        button: {
          variant: "outline",
          label: "Scarica",
          icon: { name: "download" },
          iconPosition: "after",
          iconSpacing: "0.75em",
        },
        styles: {
          base: {
            layout: { cssId: "action-root" },
            spacing: { desktop: { marginTop: "12px" } },
          },
        },
        animation: { preset: "bounce" },
      }),
      { product: context() },
    );

    expect(markup).toContain('id="action-root"');
    expect(markup).toContain("puck-button-outline");
    expect(markup).toContain("--mt-d:12px");
    expect(markup).toContain("puck-anim-bounce");
    expect(markup).toContain("inline-flex");
    expect(markup).toContain("gap:0.75em");
    expect(markup).toContain('data-icon="download"');
    expect(markup.indexOf("Scarica")).toBeLessThan(
      markup.indexOf('data-icon="download"'),
    );
  });

  it("keeps an inline block root and attaches the drag ref in the canvas", async () => {
    const productDetailConfig = getTemplateEditorConfig("PRODUCT_DETAIL");
    expect(productDetailConfig.components.ActionButton.inline).toBe(true);

    const dragRef = vi.fn();
    const host = mount(
      renderActionButtonBlock({
        ...blockProps({ action: "product.download" }),
        id: "action",
        puck: { ...puckFor(context(), true), dragRef },
      } as never) as ReactNode,
    );

    for (
      let attempt = 0;
      attempt < 50 && !dragRef.mock.calls.length;
      attempt += 1
    ) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2));
      });
    }

    expect(dragRef).toHaveBeenCalled();
    expect(host.firstElementChild?.tagName).toBe("BUTTON");
  });
});

describe("product action catalog", () => {
  it("keeps its product type and acquisition mode vocabulary in lockstep with Prisma", () => {
    expect([...PRODUCT_ACTION_TYPES].sort()).toEqual(
      Object.values(ProductType).sort(),
    );
    expect([...PRODUCT_ACTION_ACQUISITION_MODES].sort()).toEqual(
      Object.values(ProductAcquisitionMode).sort(),
    );
  });

  it("registers checkout, download and submission as code entries", () => {
    expect(PRODUCT_ACTION_KEYS).toEqual([
      "product.checkout",
      "product.download",
      "product.submission",
    ]);
    expect(PRODUCT_ACTION_CATALOG.map((entry) => entry.key)).toEqual(
      PRODUCT_ACTION_KEYS,
    );

    for (const entry of PRODUCT_ACTION_CATALOG) {
      expect(entry.label.length).toBeGreaterThan(0);
      expect(entry.defaultLabel.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(["checkout", "download", "submission"]).toContain(
        entry.behavior,
      );
      expect(typeof entry.resolve).toBe("function");
      expect(getProductActionEntry(entry.key)?.key).toBe(entry.key);
    }
  });

  it.each([
    ["product.checkout", ProductType.WEBINAR, ProductAcquisitionMode.PAID, true, "available"],
    ["product.checkout", ProductType.EBOOK, ProductAcquisitionMode.PAID, true, "available"],
    ["product.checkout", ProductType.SERVICE, ProductAcquisitionMode.PAID, true, "available"],
    ["product.checkout", ProductType.EBOOK, ProductAcquisitionMode.PAID, false, "unavailable"],
    ["product.checkout", ProductType.EBOOK, ProductAcquisitionMode.FORM, true, "inapplicable"],
    ["product.checkout", ProductType.WEBINAR, ProductAcquisitionMode.FORM, true, "inapplicable"],
    ["product.checkout", ProductType.SERVICE, ProductAcquisitionMode.FREE, true, "inapplicable"],
    ["product.checkout", ProductType.WEBINAR, ProductAcquisitionMode.AFFILIATE, true, "inapplicable"],
    ["product.download", ProductType.EBOOK, ProductAcquisitionMode.FORM, true, "available"],
    ["product.download", ProductType.EBOOK, ProductAcquisitionMode.PAID, true, "inapplicable"],
    ["product.download", ProductType.WEBINAR, ProductAcquisitionMode.FORM, true, "inapplicable"],
    ["product.download", ProductType.SERVICE, ProductAcquisitionMode.FORM, true, "inapplicable"],
    ["product.download", ProductType.EBOOK, ProductAcquisitionMode.FREE, true, "inapplicable"],
    ["product.submission", ProductType.WEBINAR, ProductAcquisitionMode.FORM, true, "available"],
    ["product.submission", ProductType.SERVICE, ProductAcquisitionMode.FORM, true, "available"],
    ["product.submission", ProductType.WEBINAR, ProductAcquisitionMode.PAID, true, "inapplicable"],
    ["product.submission", ProductType.SERVICE, ProductAcquisitionMode.PAID, true, "inapplicable"],
    ["product.submission", ProductType.EBOOK, ProductAcquisitionMode.FORM, true, "inapplicable"],
    ["product.submission", ProductType.WEBINAR, ProductAcquisitionMode.FREE, true, "inapplicable"],
  ] as const)(
    "%s on %s %s (checkout available: %s) resolves as %s",
    (action, type, mode, checkoutAvailable, expectedStatus) => {
      const product = context({
        type,
        acquisitionMode: mode,
        checkoutAvailable,
        form: {
          id: "form-1",
          content: FORM_CONTENT as never,
          gtmEventName: null,
        },
      });

      const resolution = resolveProductAction(action, product);

      expect(resolution.status).toBe(expectedStatus);
    },
  );

  it("treats checkout with an unavailable Stripe Integration as unavailable, not inapplicable", () => {
    const resolution = resolveProductAction(
      "product.checkout",
      context({
        type: ProductType.WEBINAR,
        acquisitionMode: ProductAcquisitionMode.PAID,
        checkoutAvailable: false,
      }),
    );

    expect(resolution).toEqual({
      status: "unavailable",
      reason: "Online checkout is not available.",
    });
  });

  it("treats download on an ebook without a form as inapplicable", () => {
    const resolution = resolveProductAction(
      "product.download",
      context({
        type: ProductType.EBOOK,
        acquisitionMode: ProductAcquisitionMode.FORM,
        form: null,
      }),
    );

    expect(resolution.status).toBe("inapplicable");
    if (resolution.status === "inapplicable") {
      expect(resolution.reason).toMatch(/form/i);
    }
  });

  it("treats an unknown action or missing product context as inapplicable", () => {
    expect(resolveProductAction("product.future", context()).status).toBe(
      "inapplicable",
    );
    expect(resolveProductAction("product.checkout", null).status).toBe(
      "inapplicable",
    );
  });
});

describe("ActionButton applicability and degradation", () => {
  it("renders no button publicly for each inapplicable action while keeping a canvas marker with the reason", () => {
    const cases = [
      {
        action: "product.checkout",
        product: context({
          type: ProductType.EBOOK,
          acquisitionMode: ProductAcquisitionMode.FORM,
        }),
        reason: /paid products/i,
      },
      {
        action: "product.download",
        product: context({
          type: ProductType.WEBINAR,
          acquisitionMode: ProductAcquisitionMode.FORM,
        }),
        reason: /ebooks/i,
      },
      {
        action: "product.download",
        product: context({
          type: ProductType.EBOOK,
          acquisitionMode: ProductAcquisitionMode.PAID,
        }),
        reason: /form-mode/i,
      },
      {
        action: "product.download",
        product: context({
          type: ProductType.EBOOK,
          acquisitionMode: ProductAcquisitionMode.FORM,
          form: null,
        }),
        reason: /form/i,
      },
      {
        action: "product.submission",
        product: context({
          type: ProductType.WEBINAR,
          acquisitionMode: ProductAcquisitionMode.PAID,
        }),
        reason: /form-mode/i,
      },
      {
        action: "product.submission",
        product: context({
          type: ProductType.EBOOK,
          acquisitionMode: ProductAcquisitionMode.FORM,
        }),
        reason: /webinars and services/i,
      },
    ];

    for (const testCase of cases) {
      const props = blockProps({ action: testCase.action });

      expect(renderBlock(props, { product: testCase.product })).toBe("");

      const canvas = renderBlock(props, {
        product: testCase.product,
        editing: true,
      });
      expect(canvas).toContain("Action button —");
      expect(canvas).toMatch(testCase.reason);
    }
  });

  it("renders the checkout-unavailable notice for unavailable Stripe and omits the button", () => {
    const props = blockProps({
      action: "product.checkout",
      button: { label: "Compra ora" },
    });
    const product = context({
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.PAID,
      checkoutAvailable: false,
    });

    for (const editing of [false, true]) {
      const markup = renderBlock(props, { product, editing });
      expect(markup).toContain("online non è al momento disponibile");
      expect(markup).not.toContain("Compra ora");
    }
  });

  it("omits an unknown action publicly and shows its reason in the canvas", () => {
    expect(
      renderBlock(blockProps({ action: "product.future" }), {
        product: context(),
      }),
    ).toBe("");
    expect(
      renderBlock(blockProps({ action: "product.future" }), {
        product: context(),
        editing: true,
      }),
    ).toContain("Action button — Unknown action.");
  });

  it("omits the block when no product context is present or the metadata bag is malformed", () => {
    expect(renderBlock(blockProps(), { product: null })).toBe("");
    expect(
      renderBlock(blockProps(), { product: null, editing: true }),
    ).toContain("Action button — No product context is available.");

    const malformed = renderBlock(blockProps(), {
      metadataOverride: {
        template: {
          product: { ...context(), checkoutAvailable: "yes" },
        },
      },
      editing: true,
    });
    expect(malformed).toContain("Action button — No product context is available.");
  });

  it("renders the checkout button publicly and posts the product id on click", async () => {
    const product = context({
      id: "product-root-9",
      rootId: "product-root-9",
      slug: "webinar",
      url: "/shop/corsi/webinar/",
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.PAID,
      form: null,
      title: "Webinar",
      checkoutAvailable: true,
    });
    const props = blockProps({
      action: "product.checkout",
      button: { variant: "secondary", label: "Acquista ora" },
    });

    const host = mount(
      renderActionButtonBlock({
        ...props,
        puck: puckFor(product),
      } as never) as ReactNode,
    );

    const button = host.querySelector("button");
    expect(button).not.toBeNull();
    expect(button?.textContent).toBe("Acquista ora");

    await act(async () => {
      button!.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(checkout.submit).toHaveBeenCalledWith("product-root-9");
    expect(toastError).not.toHaveBeenCalled();

    checkout.submit.mockResolvedValueOnce(false);
    await act(async () => {
      button!.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(toastError).toHaveBeenCalledWith("Qualcosa è andato storto!");
  });

  it("keeps checkout and download actions inert in the canvas", async () => {
    const host = mount(
      renderActionButtonBlock({
        ...blockProps({ action: "product.checkout" }),
        puck: puckFor(
          context({
            type: ProductType.WEBINAR,
            acquisitionMode: ProductAcquisitionMode.PAID,
          }),
          true,
        ),
      } as never) as ReactNode,
    );

    const button = host.querySelector("button");
    expect(button).not.toBeNull();

    await act(async () => {
      button!.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(checkout.submit).not.toHaveBeenCalled();
  });

  it("navigates to the submission sub-route for form-mode webinars and services", () => {
    for (const type of [ProductType.WEBINAR, ProductType.SERVICE] as const) {
      const product = context({
        type,
        acquisitionMode: ProductAcquisitionMode.FORM,
      });
      const markup = renderBlock(
        blockProps({
          action: "product.submission",
          button: { variant: "primary", label: "Vai alla submission" },
        }),
        { product },
      );

      expect(markup).toContain('href="/shop/ebooks/workbook/submission"');
      expect(markup).toContain(">Vai alla submission</a>");
      expect(markup).not.toContain("Action button —");
    }
  });

  it("draws the same markup for an available action in the canvas and on the page", () => {
    const cases = [
      {
        props: blockProps({ action: "product.download" }),
        product: context(),
      },
      {
        props: blockProps({
          action: "product.submission",
          button: { variant: "outline", label: "Vai alla submission" },
        }),
        product: context({
          type: ProductType.WEBINAR,
          acquisitionMode: ProductAcquisitionMode.FORM,
        }),
      },
      {
        props: blockProps({
          action: "product.checkout",
          button: { variant: "secondary", label: "Acquista" },
        }),
        product: context({
          type: ProductType.WEBINAR,
          acquisitionMode: ProductAcquisitionMode.PAID,
          checkoutAvailable: true,
        }),
      },
    ];

    for (const testCase of cases) {
      const published = renderBlock(testCase.props, {
        product: testCase.product,
      });
      const canvas = renderBlock(testCase.props, {
        product: testCase.product,
        editing: true,
      });

      expect(published).not.toBe("");
      expect(canvas).toBe(published);
    }
  });

  it("previews the same availability in the canvas from the sample product metadata", () => {
    const available = context({
      type: ProductType.EBOOK,
      acquisitionMode: ProductAcquisitionMode.FORM,
    });
    const unavailable = context({
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.FORM,
    });

    expect(
      renderBlock(blockProps({ action: "product.download" }), {
        product: available,
        editing: true,
      }),
    ).toContain(">Scarica</button>");

    expect(
      renderBlock(blockProps({ action: "product.download" }), {
        product: unavailable,
        editing: true,
      }),
    ).toContain("Action button — Only ebooks can be downloaded.");
  });
});
