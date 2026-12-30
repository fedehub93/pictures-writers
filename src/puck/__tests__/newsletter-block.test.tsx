// @vitest-environment happy-dom
import type {
  CustomField,
  Field,
  Metadata,
  PuckContext,
} from "@puckeditor/core";
import { act, createElement, type ComponentType, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector({
        appState: { ui: { viewports: { current: { width: 1280 } } } },
        data: { root: { props: {} } },
        selectedItem: { props: {} },
      }),
  };
});

vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

vi.mock("@/actions/subscribe", () => ({
  subscribe: vi.fn(),
}));

vi.mock("@next/third-parties/google", () => ({
  sendGTMEvent: vi.fn(),
}));

import { sendGTMEvent } from "@next/third-parties/google";
import { subscribe } from "@/actions/subscribe";
import { RecaptchaSiteKeyProvider } from "@/shared/providers/recaptcha-site-key-provider";
import { dynamicTextSource, type DynamicSources } from "@/shared/lib/dynamic-sources";
import { resolveDynamicValuesInPuckData } from "@/shared/lib/resolve-dynamic-values";

import { BLOCK_DEFAULT_PROPS } from "@/puck/blocks/defaults";
import {
  NEWSLETTER_DEFAULT_PROPS,
  NEWSLETTER_DEFAULT_CONTENT,
  NEWSLETTER_DEFAULT_BUTTON_LABEL,
  NEWSLETTER_DEFAULT_EMAIL_PLACEHOLDER,
  NEWSLETTER_DEFAULT_ERROR_MESSAGE,
  NEWSLETTER_DEFAULT_FORM_LOCATION,
  NEWSLETTER_DEFAULT_SUCCESS_MESSAGE,
} from "@/puck/blocks/Newsletter/defaults";
import {
  config as pageEditorConfig,
  editorComponentConfigs,
} from "@/puck/config";
import { contentFieldPath } from "@/puck/editor/text-edit-mode/content-field";
import { richTextFields } from "@/puck/fields/rich-text";
import {
  RICH_TEXT_PLACEHOLDERS,
  richTextDescriptors,
} from "@/puck/fields/rich-text/presets";
import { renderPublicRichText } from "@/puck/fields/rich-text/public-render";
import { applyBlockDefaultsInPuckData } from "@/puck/lib/apply-block-defaults";
import { mergePropsWithDefaults } from "@/puck/lib/merge-props";
import { editorConfigForRegion } from "@/puck/region/editor-config";
import { renderConfigForRegion } from "@/puck/region/render-config";
import {
  pageRenderConfig,
  renderComponentConfigs,
} from "@/puck/render-config";
import { getTemplateEditorConfig } from "@/puck/template/editor-config";
import WidgetNewsletter from "@/shared/components/widget/newsletter";

import { declarations, readPuckBaseRules } from "./helpers/css-rules";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

function renderEditor(
  props: Record<string, unknown>,
  metadata: Metadata = {},
) {
  const component = getTemplateEditorConfig("POST_DETAIL").components.Newsletter;
  const render = component.render as (
    props: Record<string, unknown>,
  ) => ReactNode;

  return renderToStaticMarkup(
    render({
      ...mergePropsWithDefaults(NEWSLETTER_DEFAULT_PROPS, {
        content: "Authored copy",
        ...props,
      }),
      id: "newsletter",
      puck: { ...PUCK, metadata, isEditing: true },
    }),
  );
}

function renderPublic(
  props: Record<string, unknown>,
  metadata: Metadata = {},
) {
  const render = renderComponentConfigs.Newsletter.render as (
    props: Record<string, unknown>,
  ) => ReactNode;

  return renderToStaticMarkup(
    render({
      ...mergePropsWithDefaults(NEWSLETTER_DEFAULT_PROPS, {
        content: "Authored copy",
        ...props,
      }),
      id: "newsletter",
      puck: { ...PUCK, metadata, isEditing: false },
    }),
  );
}

function publicRichText(value: string) {
  return renderPublicRichText({
    value,
    field: richTextDescriptors.text,
  } as never);
}

let styleRoot: Root | null = null;
let styleContainer: HTMLDivElement | null = null;
let mountRoot: Root | null = null;
let mountContainer: HTMLDivElement | null = null;
let executeRecaptcha: ReturnType<typeof vi.fn<() => Promise<string>>>;

beforeEach(() => {
  executeRecaptcha = vi.fn(async () => "token");
  window.grecaptcha = {
    ready: (callback) => callback(),
    execute: executeRecaptcha,
  };
  window.history.replaceState({}, "", "/blog/test-post");
  document.title = "Test post";
});

afterEach(() => {
  act(() => {
    styleRoot?.unmount();
    mountRoot?.unmount();
  });
  styleContainer?.remove();
  mountContainer?.remove();
  styleRoot = null;
  styleContainer = null;
  mountRoot = null;
  mountContainer = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
  delete window.grecaptcha;
});

function mountNewsletter(
  render: ComponentType<Record<string, unknown>>,
  props: Record<string, unknown>,
  options: { editing?: boolean; raw?: boolean } = {},
) {
  mountContainer = document.createElement("div");
  document.body.appendChild(mountContainer);
  mountRoot = createRoot(mountContainer);

  const componentProps = options.raw
    ? props
    : {
        ...mergePropsWithDefaults(NEWSLETTER_DEFAULT_PROPS, {
          content: <p>Authored copy</p>,
          ...props,
        }),
        id: "newsletter",
        puck: { ...PUCK, isEditing: options.editing ?? false },
      };

  act(() => {
    mountRoot!.render(
      <RecaptchaSiteKeyProvider siteKey="site-key">
        {createElement(render, componentProps)}
      </RecaptchaSiteKeyProvider>,
    );
  });

  return mountContainer;
}

function setEmail(host: HTMLElement, value: string) {
  const input = host.querySelector<HTMLInputElement>('input[name="email"]');
  expect(input).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  act(() => {
    setter.call(input, value);
    input!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function submitHost(host: HTMLElement) {
  const form = host.querySelector("form");
  expect(form).not.toBeNull();
  act(() => {
    form!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  });
  await flush();
}

async function waitFor(predicate: () => void) {
  const startedAt = Date.now();
  for (;;) {
    try {
      predicate();
      return;
    } catch (error) {
      if (Date.now() - startedAt > 1500) throw error;
      await flush();
    }
  }
}

function mountStylesField(field: Field, value: Record<string, unknown>) {
  styleContainer = document.createElement("div");
  document.body.appendChild(styleContainer);
  styleRoot = createRoot(styleContainer);

  const FieldComponent = (field as CustomField<Record<string, unknown>>)
    .render as unknown as ComponentType<Record<string, unknown>>;

  act(() => {
    styleRoot!.render(
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={value}
        onChange={vi.fn()}
      />,
    );
  });

  return styleContainer;
}

describe("Newsletter palette and fields", () => {
  it("is offered only in the POST_DETAIL template palette", () => {
    const postDetail = getTemplateEditorConfig("POST_DETAIL");

    expect(postDetail.components.Newsletter).toBeDefined();
    expect(postDetail.categories?.dynamic?.components).toContain("Newsletter");

    for (const pageType of [
      "PRODUCT_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.Newsletter, pageType).toBeUndefined();
      for (const category of Object.values(config.categories ?? {})) {
        expect(category.components, pageType).not.toContain("Newsletter");
      }
    }

    expect(pageEditorConfig.components.Newsletter).toBeUndefined();
    for (const category of Object.values(pageEditorConfig.categories ?? {})) {
      expect(category.components).not.toContain("Newsletter");
    }

    for (const region of ["HEADER", "FOOTER"] as const) {
      expect(
        editorConfigForRegion(region).components.Newsletter,
      ).toBeUndefined();
      expect(
        renderConfigForRegion(region).components.Newsletter,
      ).toBeUndefined();
      for (const category of Object.values(
        editorConfigForRegion(region).categories ?? {},
      )) {
        expect(category.components).not.toContain("Newsletter");
      }
    }
  });

  it("remains renderable on the public render path", () => {
    expect(pageRenderConfig.components.Newsletter).toBeDefined();
    expect(renderComponentConfigs.Newsletter).toBeDefined();
    expect(renderPublic({})).toContain('data-variant="default"');
  });

  it("declares the fields, defaults and shared style groups", () => {
    const newsletter =
      getTemplateEditorConfig("POST_DETAIL").components.Newsletter;

    expect(Object.keys(newsletter.fields ?? {})).toEqual([
      "content",
      "emailPlaceholder",
      "buttonLabel",
      "successMessage",
      "errorMessage",
      "buttonVariant",
      "formLocation",
      "styles",
      "animation",
    ]);
    expect(newsletter.fields?.content).toBe(richTextFields.text);
    expect(
      renderComponentConfigs.Newsletter.fields?.content,
    ).toBe(richTextDescriptors.text);
    const placeholderExtension = (
      newsletter.fields?.content as {
        tiptap?: {
          extensions?: {
            name?: string;
            options?: { placeholder?: string };
          }[];
        };
      }
    ).tiptap?.extensions?.find(
      (extension) => extension.name === "placeholder",
    );
    expect(placeholderExtension?.options?.placeholder).toBe(
      RICH_TEXT_PLACEHOLDERS.text,
    );
    for (const [name, field] of Object.entries(newsletter.fields ?? {})) {
      if (name === "content") continue;
      expect(field.type).toBe("custom");
    }

    expect(newsletter.defaultProps).toBe(BLOCK_DEFAULT_PROPS.Newsletter);
    expect(newsletter.defaultProps).toBe(NEWSLETTER_DEFAULT_PROPS);
    expect(newsletter.defaultProps).toEqual({
      content: NEWSLETTER_DEFAULT_CONTENT,
      emailPlaceholder: NEWSLETTER_DEFAULT_EMAIL_PLACEHOLDER,
      buttonLabel: NEWSLETTER_DEFAULT_BUTTON_LABEL,
      successMessage: NEWSLETTER_DEFAULT_SUCCESS_MESSAGE,
      errorMessage: NEWSLETTER_DEFAULT_ERROR_MESSAGE,
      buttonVariant: "default",
      formLocation: NEWSLETTER_DEFAULT_FORM_LOCATION,
    });
    expect(newsletter.inline).toBe(true);
    expect(editorComponentConfigs.Newsletter).toBeDefined();
    expect(contentFieldPath(newsletter)).toBe("content");

    const host = mountStylesField(newsletter.fields?.styles as Field, {
      base: { layout: { desktop: { display: "flex" } } },
    });
    const rows = Array.from(
      host.querySelectorAll<HTMLElement>("[data-style-group]"),
    );

    expect(rows.map((row) => row.dataset.styleGroup)).toEqual([
      "layout",
      "size",
      "spacing",
      "typography",
      "decoration",
    ]);
    expect(host.querySelector("#display")).not.toBeNull();
    expect(host.querySelector("#direction")).toBeNull();
    expect(host.querySelector("#cssId")).not.toBeNull();
  });

  it("registers a Newsletter element label and icon", async () => {
    const meta = await import("@/puck/editor/ui/view/element-meta");

    expect(meta.ELEMENT_LABELS.Newsletter).toBe("Newsletter");
    expect(meta.ELEMENT_ICONS.Newsletter).toBeDefined();
  });

  it("keeps the legacy form copy defaults with settings tokens and no privacy URL", () => {
    expect(NEWSLETTER_DEFAULT_PROPS.emailPlaceholder).toBe(
      "mario.rossi@gmail.com",
    );
    expect(NEWSLETTER_DEFAULT_PROPS.buttonLabel).toBe(
      "Sì, voglio scrivere meglio",
    );
    expect(NEWSLETTER_DEFAULT_PROPS.successMessage).toContain(
      "Benvenuto a bordo!",
    );
    expect(NEWSLETTER_DEFAULT_PROPS.errorMessage).toBe(
      "oppure contattaci scrivendo a {{ settings.contactEmail }}.",
    );
    expect(NEWSLETTER_DEFAULT_PROPS.content).toContain(
      "{{ settings.siteName }}",
    );
    expect(NEWSLETTER_DEFAULT_PROPS.content).toContain("<ul>");
    expect(NEWSLETTER_DEFAULT_PROPS.content).toContain("Privacy Policy");
    expect(NEWSLETTER_DEFAULT_PROPS.content).toContain("<a href=");
    expect(NEWSLETTER_DEFAULT_PROPS.content).not.toContain("iubenda");
  });
});

describe("Newsletter render", () => {
  it("renders the box starting look as a style-variable class without a border", () => {
    const markup = renderPublic({});

    expect(markup).toContain("puck-newsletter");
    expect(markup).toContain("puck-deco");
    expect(markup).toContain("puck-newsletter-box");
    expect(markup).toContain("flex flex-col gap-6");
    expect(markup).not.toContain("snippet");
    expect(markup).not.toContain("border-2");
    expect(markup).not.toContain("px-8");
  });

  it("declares the Newsletter box starting look as Style variables after the resets", () => {
    const rules = readPuckBaseRules();
    const selector = ".puck-newsletter-box";
    const matches = (rule: (typeof rules)[number]) =>
      !rule.media &&
      rule.selector
        .split(",")
        .map((part) => part.replace(/\s+/g, " ").trim())
        .includes(selector);
    const rule = rules.find(matches);

    if (!rule) throw new Error(`puck-base.css has no rule for ${selector}`);

    const props = declarations(rule);
    expect(props.get("--w-d")).toBe("100%");
    expect(props.get("--pt-d")).toBe("2.5rem");
    expect(props.get("--pr-d")).toBe("2rem");
    expect(props.get("--pb-d")).toBe("2.5rem");
    expect(props.get("--pl-d")).toBe("2rem");
    expect(props.get("--bgc-d")).toBe("var(--primary-foreground)");
    expect(props.get("--rtl-d")).toBe("var(--radius)");
    expect([...props.keys()].every((name) => name.startsWith("--"))).toBe(true);

    const ruleIndex = rules.findIndex(matches);
    const dimReset = rules.findIndex(
      (candidate) =>
        !candidate.media &&
        candidate.selector.split(",").some((part) => part.trim() === ".puck-dim") &&
        declarations(candidate).has("--pt-d"),
    );
    const decoReset = rules.findIndex(
      (candidate) =>
        !candidate.media &&
        candidate.selector.split(",").some((part) => part.trim() === ".puck-deco") &&
        declarations(candidate).has("--bgc-d"),
    );

    expect(ruleIndex).toBeGreaterThan(dimReset);
    expect(ruleIndex).toBeGreaterThan(decoReset);
  });

  it("publishes clean root-owned rich text HTML with no editor wrapper", () => {
    const html =
      '<h2>Weekly craft</h2><p>Read <strong>more</strong> <mark style="background-color: var(--accent)">today</mark> and <a href="/privacy/">privacy</a>.</p><ul><li>One</li><li>Two</li></ul>';
    const markup = renderPublic({ content: publicRichText(html) });

    expect(markup).toContain("<h2>Weekly craft</h2>");
    expect(markup).toContain("<strong>more</strong>");
    expect(markup).toContain("<mark");
    expect(markup).toContain('href="/privacy/"');
    expect(markup).toContain("<ul><li><p>One</p></li><li><p>Two</p></li></ul>");
    expect(markup).not.toContain("&lt;h2&gt;");
    expect(markup).not.toContain("contenteditable");
    expect(markup).not.toContain("RichTextEditor");
    expect(markup).not.toContain("[data-placeholder]");
    expect(markup).toContain("puck-newsletter-copy");
  });

  it("renders the authored copy resolved against the settings sources", () => {
    const html =
      "<p>Join {{ settings.siteName }} and write to {{ settings.contactEmail }}</p>";
    const sources: DynamicSources = {
      "settings.siteName": dynamicTextSource("Public Site"),
      "settings.contactEmail": dynamicTextSource("hello@public.test"),
    };
    const resolved = resolveDynamicValuesInPuckData(
      { content: [{ props: { content: html } }] },
      sources,
    );
    const markup = renderPublic({
      content: publicRichText(resolved.content[0]!.props.content),
    });

    expect(markup).not.toContain("{{ settings.");
    expect(markup).toContain("Join Public Site and write to hello@public.test");
  });

  it("resolves token-bearing plain props in the template canvas preview", () => {
    const markup = renderEditor(
      {
        content: <p>Preview copy</p>,
        emailPlaceholder: "{{ settings.contactEmail }}",
        buttonLabel: "Join {{ settings.siteName }}",
        errorMessage:
          "Write to {{ settings.contactEmail }} about {{ settings.siteName }}",
      },
      {
        template: {
          sources: {
            "settings.siteName": dynamicTextSource("Preview Site"),
            "settings.contactEmail": dynamicTextSource("preview@site.test"),
          },
        },
      },
    );

    expect(markup).toContain('placeholder="preview@site.test"');
    expect(markup).toContain("Join Preview Site");
    expect(markup).not.toContain("{{ settings.");
  });

  it("resolves the token-bearing default copy in the template canvas preview", () => {
    const markup = renderEditor(
      { content: NEWSLETTER_DEFAULT_CONTENT },
      {
        template: {
          sources: {
            "settings.siteName": dynamicTextSource("Default Preview Site"),
            "settings.contactEmail": dynamicTextSource("default@preview.test"),
          },
        },
      },
    );

    expect(markup).toContain(
      "Entra nella community di sceneggiatori di Default Preview Site",
    );
    expect(markup).not.toContain("{{ settings.");
  });

  it("maps each buttonVariant choice to the design-system button variant", () => {
    expect(renderPublic({ buttonVariant: undefined })).toContain(
      'data-variant="default"',
    );

    for (const variant of ["secondary", "outline", "ghost"] as const) {
      expect(renderPublic({ buttonVariant: variant })).toContain(
        `data-variant="${variant}"`,
      );
    }
  });

  it("submits through the shared flow and sends fixed event data with the chosen formLocation", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: true,
      message: "Email di conferma inviata!",
    });

    const host = mountNewsletter(
      renderComponentConfigs.Newsletter.render as ComponentType<
        Record<string, unknown>
      >,
      {
        formLocation: "post_sidebar",
        successMessage: "Check your inbox.",
      },
    );
    setEmail(host, "reader@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.textContent).toContain("Check your inbox.");
    });

    expect(executeRecaptcha).toHaveBeenCalledWith("site-key", {
      action: "subscribe_newsletter",
    });
    expect(subscribe).toHaveBeenCalledWith(
      { email: "reader@example.com" },
      "token",
    );
    expect(sendGTMEvent).toHaveBeenCalledTimes(1);
    expect(sendGTMEvent).toHaveBeenCalledWith({
      event: "newsletter_signup",
      form_type: "newsletter",
      form_location: "post_sidebar",
      page_path: "/blog/test-post",
      page_title: "Test post",
      email_domain: "example.com",
    });
    expect(host.querySelector("form")).toBeNull();
    expect(host.querySelector(".newsletter__success")).not.toBeNull();
    expect(host.textContent).not.toContain("Authored copy");
  });

  it("shows the error panel with retry and the authored error message", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: false,
      message: "Qualcosa è andato storto! Riprovare.",
    });

    const host = mountNewsletter(
      renderComponentConfigs.Newsletter.render as ComponentType<
        Record<string, unknown>
      >,
      { errorMessage: "Write to our support." },
    );
    setEmail(host, "reader@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__error")).not.toBeNull();
    });

    const panel = host.querySelector(".newsletter__error")!;
    expect(panel.textContent).toContain("Ooops, qualcosa è andato storto...");
    expect(panel.textContent).toContain("riprova");
    expect(panel.textContent).toContain("Write to our support.");
    expect(sendGTMEvent).not.toHaveBeenCalled();

    act(() => {
      panel
        .querySelector("button")!
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(host.querySelector(".newsletter__error")).toBeNull();
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("resolves the token-bearing default error message before the public render", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: false,
      message: "Qualcosa è andato storto! Riprovare.",
    });
    const source: DynamicSources = {
      "settings.siteName": dynamicTextSource("Default Site"),
      "settings.contactEmail": dynamicTextSource("help@default.test"),
    };
    const withDefaults = applyBlockDefaultsInPuckData({
      root: {},
      content: [{ type: "Newsletter", props: { id: "newsletter" } }],
    });
    const resolved = resolveDynamicValuesInPuckData(
      withDefaults,
      source,
    ).content[0]!.props as Record<string, unknown>;

    const host = mountNewsletter(
      renderComponentConfigs.Newsletter.render as ComponentType<
        Record<string, unknown>
      >,
      {
        ...resolved,
        content: publicRichText(String(resolved.content)),
      },
    );
    setEmail(host, "reader@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__error")).not.toBeNull();
    });

    expect(host.querySelector(".newsletter__error")!.textContent).toContain(
      "oppure contattaci scrivendo a help@default.test.",
    );
  });

  it("is inert while editing and keeps the published markup unchanged", async () => {
    const published = renderPublic({
      content: <p>Same copy</p>,
    });
    const editing = renderEditor({
      content: <p>Same copy</p>,
    });

    expect(editing).toBe(published);

    const host = mountNewsletter(
      editorComponentConfigs.Newsletter.render as ComponentType<
        Record<string, unknown>
      >,
      {},
      { editing: true },
    );
    setEmail(host, "reader@example.com");
    await submitHost(host);
    await flush();

    expect(executeRecaptcha).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(sendGTMEvent).not.toHaveBeenCalled();
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("renders the same markup in the editor and public configs", () => {
    const props = {
      content: <p>Same copy</p>,
      emailPlaceholder: "you@example.com",
      buttonLabel: "Join now",
      successMessage: "Check your inbox.",
      errorMessage: "Write to us.",
      buttonVariant: "outline" as const,
      formLocation: "post_sidebar",
      styles: {
        base: {
          layout: { cssId: "newsletter-id" },
          size: { desktop: { width: "100%" } },
          spacing: { desktop: { marginTop: "12px" } },
          typography: {
            desktop: { fontSize: "14px", textTransform: "uppercase" as const },
          },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
      animation: { preset: "bounce" as const },
    };

    const editor = renderEditor(props);
    const publicMarkup = renderPublic(props);

    expect(editor).toBe(publicMarkup);
    expect(editor).toContain('id="newsletter-id"');
    expect(editor).toContain("puck-anim-bounce");
    expect(editor).toContain("--mt-d:12px");
    expect(editor).toContain("--tt-d:uppercase");
    expect(editor.match(/puck-block-root/g)).toHaveLength(1);
  });

  it("keeps the legacy widget on the shared form with the legacy copy and location", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: true,
      message: "Email di conferma inviata!",
    });
    const html = renderToStaticMarkup(
      <WidgetNewsletter
        label="Strumenti settimanali per sceneggiatori"
        contactEmail="staff@example.test"
        siteName="Pictures Writers"
      />,
    );

    expect(html).toContain('id="newsletter_form"');
    expect(html).toContain("Strumenti settimanali");
    expect(html).toContain("https://www.iubenda.com/privacy-policy/49078580");
    expect(html).toContain('placeholder="mario.rossi@gmail.com"');
    expect(html).toContain('data-variant="default"');

    const host = mountNewsletter(
      WidgetNewsletter as unknown as ComponentType<Record<string, unknown>>,
      {
        label: "Newsletter",
        contactEmail: "staff@example.test",
        siteName: "Pictures Writers",
      },
      { raw: true },
    );
    setEmail(host, "legacy@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(sendGTMEvent).toHaveBeenCalledTimes(1);
    });

    expect(sendGTMEvent).toHaveBeenCalledWith({
      event: "newsletter_signup",
      form_type: "newsletter",
      form_location: "blog_post_bottom",
      page_path: "/blog/test-post",
      page_title: "Test post",
      email_domain: "example.com",
    });
  });

  it("locks the canvas form controls until the newsletter text editor is armed", () => {
    const rules = readPuckBaseRules();
    const selector =
      "[data-puck-component].puck-newsletter:not([data-text-editing]) form";
    const rule = rules.find(
      (candidate) =>
        !candidate.media &&
        candidate.selector
          .split(",")
          .map((part) => part.replace(/\s+/g, " ").trim())
          .includes(selector),
    );

    if (!rule) throw new Error(`puck-base.css has no rule for ${selector}`);

    expect(declarations(rule).get("pointer-events")).toBe("none !important");
    expect(renderPublic({ content: <p>Copy</p> })).toContain("puck-newsletter");
  });
});
