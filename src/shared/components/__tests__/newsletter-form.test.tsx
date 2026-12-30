// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/actions/subscribe", () => ({
  subscribe: vi.fn(),
}));

vi.mock("@next/third-parties/google", () => ({
  sendGTMEvent: vi.fn(),
}));

import { sendGTMEvent } from "@next/third-parties/google";
import { subscribe } from "@/actions/subscribe";
import { RecaptchaSiteKeyProvider } from "@/shared/providers/recaptcha-site-key-provider";

import { NewsletterForm } from "../newsletter-form";
import WidgetNewsletter from "../widget/newsletter";

const baseFormProps = {
  copy: <p>Custom main copy</p>,
  emailPlaceholder: "you@example.com",
  buttonLabel: "Join now",
  successMessage: "Check your inbox.",
  errorMessage: "Write to us.",
  formLocation: "sidebar_top",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;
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
    root?.unmount();
  });
  container?.remove();
  container = null;
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
  delete window.grecaptcha;
});

function mount(node: ReactNode) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(
      <RecaptchaSiteKeyProvider siteKey="site-key">
        {node}
      </RecaptchaSiteKeyProvider>,
    );
  });
  return container;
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

describe("NewsletterForm shared component", () => {
  it("renders parameterised copy and the chosen button variant", () => {
    const html = renderToStaticMarkup(
      <NewsletterForm
        {...baseFormProps}
        copy={<p>Authored rich text copy</p>}
        buttonVariant="outline"
      />,
    );

    expect(html).toContain("Authored rich text copy");
    expect(html).toContain('placeholder="you@example.com"');
    expect(html).toContain("Join now");
    expect(html).toContain('data-variant="outline"');
  });

  it("maps every supported variant to the design-system button variant", () => {
    for (const variant of [
      "default",
      "secondary",
      "outline",
      "ghost",
    ] as const) {
      const html = renderToStaticMarkup(
        <NewsletterForm {...baseFormProps} buttonVariant={variant} />,
      );
      expect(html).toContain(`data-variant="${variant}"`);
    }

    const defaultHtml = renderToStaticMarkup(
      <NewsletterForm {...baseFormProps} />,
    );
    expect(defaultHtml).toContain('data-variant="default"');
  });

  it("submits with the configured location and shows the success message", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: true,
      message: "Email di conferma inviata!",
    });

    const host = mount(<NewsletterForm {...baseFormProps} />);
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
      form_location: "sidebar_top",
      page_path: "/blog/test-post",
      page_title: "Test post",
      email_domain: "example.com",
    });
    expect(host.querySelector("form")).toBeNull();
    expect(host.textContent).not.toContain("Custom main copy");
  });

  it("shows the error panel with retry and the configured error message", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: false,
      message: "Qualcosa è andato storto! Riprovare.",
    });

    const host = mount(<NewsletterForm {...baseFormProps} />);
    setEmail(host, "reader@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__error")).not.toBeNull();
    });

    const panel = host.querySelector(".newsletter__error")!;
    expect(panel.textContent).toContain("Ooops, qualcosa è andato storto...");
    expect(panel.textContent).toContain("riprova");
    expect(panel.textContent).toContain("Write to us.");
    expect(host.querySelector("form")).toBeNull();
    expect(sendGTMEvent).not.toHaveBeenCalled();

    act(() => {
      panel
        .querySelector("button")!
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(host.querySelector(".newsletter__error")).toBeNull();
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("is inert while editing and keeps the published markup unchanged", async () => {
    const published = renderToStaticMarkup(
      <NewsletterForm {...baseFormProps} />,
    );
    const editing = renderToStaticMarkup(
      <NewsletterForm {...baseFormProps} editing />,
    );
    expect(editing).toBe(published);

    const host = mount(<NewsletterForm {...baseFormProps} editing />);
    setEmail(host, "reader@example.com");
    await submitHost(host);
    await flush();

    expect(executeRecaptcha).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(sendGTMEvent).not.toHaveBeenCalled();
    expect(host.querySelector("form")).not.toBeNull();
  });
});

describe("legacy WidgetNewsletter through the shared form", () => {
  it("renders the legacy copy, privacy link and primary button", () => {
    const html = renderToStaticMarkup(
      <WidgetNewsletter
        label="Strumenti settimanali per sceneggiatori"
        contactEmail="staff@example.test"
        siteName="Pictures Writers"
      />,
    );

    expect(html).toContain('id="newsletter_form"');
    expect(html).toContain('class="snippet newsletter relative"');
    expect(html).toContain("Strumenti settimanali per sceneggiatori");
    expect(html).toContain("Entra nella community di sceneggiatori di Pictures Writers");
    expect(html).toContain("Guide pratiche e analisi dei film che fanno scuola");
    expect(html).toContain("Notizie sui laboratori e gli eventi Pictures Writers");
    expect(html).toContain("https://www.iubenda.com/privacy-policy/49078580");
    expect(html).toContain("Privacy Policy");
    expect(html).toContain("di Pictures Writers.");
    expect(html).toContain('placeholder="mario.rossi@gmail.com"');
    expect(html).toContain("Sì, voglio scrivere meglio");
    expect(html).toContain('data-variant="default"');
  });

  it("submits the legacy flow and sends the legacy GTM payload", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: true,
      message: "Email di conferma inviata!",
    });

    const host = mount(
      <WidgetNewsletter
        label="Newsletter"
        contactEmail="staff@example.test"
        siteName="Pictures Writers"
      />,
    );
    setEmail(host, "mario.rossi@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__success")).not.toBeNull();
    });

    expect(executeRecaptcha).toHaveBeenCalledWith("site-key", {
      action: "subscribe_newsletter",
    });
    expect(subscribe).toHaveBeenCalledWith(
      { email: "mario.rossi@example.com" },
      "token",
    );
    expect(sendGTMEvent).toHaveBeenCalledTimes(1);
    expect(sendGTMEvent).toHaveBeenCalledWith({
      event: "newsletter_signup",
      form_type: "newsletter",
      form_location: "blog_post_bottom",
      page_path: "/blog/test-post",
      page_title: "Test post",
      email_domain: "example.com",
    });

    expect(host.querySelector(".newsletter__success")!.textContent).toContain(
      "Benvenuto a bordo! Controlla la tua inbox per confermare l'iscrizione. Ci vediamo nella prossima email.",
    );
    expect(host.querySelector(".newsletter__success")!.textContent).toContain(
      "Potrai annullare la sottoscrizione in qualsiasi momento",
    );
    expect(host.querySelector(".newsletter__box")).toBeNull();
    expect(host.querySelector("form")).toBeNull();
    expect(host.textContent).toContain("Newsletter");
  });

  it("shows the legacy error panel, names the contact email and retries", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: false,
      message: "Qualcosa è andato storto! Riprovare.",
    });

    const host = mount(
      <WidgetNewsletter
        label="Newsletter"
        contactEmail="staff@example.test"
        siteName={null}
      />,
    );
    setEmail(host, "mario.rossi@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__error")).not.toBeNull();
    });

    const panel = host.querySelector(".newsletter__error")!;
    expect(panel.textContent).toContain("Ooops, qualcosa è andato storto...");
    expect(panel.querySelector("strong")?.textContent).toBe(
      "staff@example.test",
    );
    expect(panel.textContent).toContain("oppure contattaci scrivendo a");
    expect(sendGTMEvent).not.toHaveBeenCalled();

    act(() => {
      panel
        .querySelector("button")!
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(host.querySelector(".newsletter__error")).toBeNull();
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("falls back to the generic support line without a contact email", async () => {
    vi.mocked(subscribe).mockResolvedValue({
      success: false,
      message: "Qualcosa è andato storto! Riprovare.",
    });

    const host = mount(
      <WidgetNewsletter label="Newsletter" contactEmail={null} siteName={null} />,
    );
    setEmail(host, "mario.rossi@example.com");
    await submitHost(host);

    await waitFor(() => {
      expect(host.querySelector(".newsletter__error")).not.toBeNull();
    });

    expect(host.querySelector(".newsletter__error")!.textContent).toContain(
      "oppure contattaci scrivendo a il supporto.",
    );
  });
});
