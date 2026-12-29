// @vitest-environment happy-dom
import type { CustomField } from "@puckeditor/core";
import type { DynamicPickerSource } from "@/shared/lib/dynamic-picker";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/trpc/client", () => {
  const queryOptions = (input: unknown) => ({
    queryKey: ["dynamic-picker-test", input],
    queryFn: () => new Promise<never>(() => undefined),
    initialData: { items: [] },
  });
  const getMany = { getMany: { queryOptions } };

  return {
    useTRPC: () => ({
      pages: getMany,
      posts: getMany,
      products: getMany,
      categories: getMany,
      productCategories: getMany,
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

import {
  dynamicImageSource,
  dynamicTextSource,
} from "@/shared/lib/dynamic-sources";

import { gateEditorConfig } from "../editor/text-edit-mode/text-edit-gate";
import { PuckMetadataProvider } from "../metadata-context";
import { config as pageConfig } from "../config";
import { ButtonContentField } from "../blocks/Button/field";
import type { ButtonContentProps } from "../blocks/Button/types";
import { ImageField, type ImageFieldValue } from "../fields/image";
import { LinkView } from "../fields/link/ui/view/link-view";
import type { LinkValue } from "../fields/link/types";
import {
  DynamicTextInput,
  DynamicTextarea,
} from "../fields/dynamic-values/dynamic-text-input";
import type { DynamicPickerMetadata } from "../fields/dynamic-values/metadata";

const SOURCES: DynamicPickerSource[] = [
  {
    key: "post.title",
    label: "Title",
    group: "Post",
    category: "text",
    preview: "The Shining",
  },
  {
    key: "post.url",
    label: "Post URL",
    group: "Post",
    category: "url",
    preview: "/the-shining/",
  },
  {
    key: "post.cover",
    label: "Cover image",
    group: "Post",
    category: "image",
    preview: "/media/cover.jpg",
  },
  {
    key: "settings.siteName",
    label: "Site name",
    group: "Site",
    category: "text",
    preview: "Pictures Writers",
  },
  {
    key: "settings.siteUrl",
    label: "Site URL",
    group: "Site",
    category: "url",
    preview: "https://site.example",
  },
];

const METADATA: DynamicPickerMetadata = { dynamicValues: { sources: SOURCES } };

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
});

function mount(
  node: ReactNode,
  metadata: DynamicPickerMetadata = METADATA,
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(
      <QueryClientProvider client={new QueryClient()}>
        <PuckMetadataProvider value={metadata}>{node}</PuckMetadataProvider>
      </QueryClientProvider>,
    );
  });

  return container;
}

function click(element: Element | null | undefined) {
  expect(element).toBeTruthy();
  act(() => {
    element!.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

function typeInto(
  input: HTMLInputElement,
  text: string,
  caret = text.length,
) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;

  act(() => {
    setValue.call(input, text);
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function popover() {
  return document.querySelector<HTMLElement>("[cmdk-root]");
}

function commandItems(scope: ParentNode = document) {
  return Array.from(scope.querySelectorAll<HTMLElement>("[cmdk-item]"));
}

function commandItem(text: string) {
  return commandItems().find((item) =>
    item.textContent?.includes(text),
  );
}

function dynamicButton(scope: ParentNode = document) {
  return scope.querySelector<HTMLButtonElement>(
    'button[title="Dynamic value"]',
  );
}

function TextInputHarness({
  initial = "",
  dynamic = "text",
  onDynamicSource,
}: {
  initial?: string;
  dynamic?: "text" | "url";
  onDynamicSource?: (key: string) => void;
}) {
  const [value, setValue] = useState(initial);

  return (
    <>
      <DynamicTextInput
        name="probe"
        value={value}
        onChange={setValue}
        dynamic={dynamic}
        onDynamicSource={onDynamicSource}
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe("in-field dynamic picker", () => {
  it("opens a grouped, compatible, previewed popover and inserts a token at the caret", () => {
    const view = mount(<TextInputHarness initial="Read " />);
    const input = view.querySelector<HTMLInputElement>("#probe")!;
    input.focus();
    input.setSelectionRange(5, 5);

    click(dynamicButton(view));

    expect(popover()).not.toBeNull();
    const items = commandItems();
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Title"),
      expect.stringContaining("Site name"),
    ]);
    expect(popover()!.textContent).toContain("The Shining");
    expect(popover()!.textContent).toContain("Pictures Writers");
    expect(popover()!.textContent).not.toContain("Post URL");
    expect(popover()!.textContent).not.toContain("Cover image");
    expect(popover()!.textContent).toContain("Post");
    expect(popover()!.textContent).toContain("Site");

    click(commandItem("Title"));

    expect(view.querySelector('[data-testid="value"]')?.textContent).toBe(
      "Read {{ post.title }}",
    );
    expect(popover()).toBeNull();
    // Raw while editing, resolved preview against the sample underneath.
    expect(view.textContent).toContain("Read The Shining");
  });

  it("opens the same popover from the {{ typeahead and replaces the fragment", () => {
    const view = mount(<TextInputHarness />);
    const input = view.querySelector<HTMLInputElement>("#probe")!;

    typeInto(input, "Hi {{");

    expect(popover()).not.toBeNull();
    expect(commandItems().map((item) => item.textContent)).toEqual([
      expect.stringContaining("Title"),
      expect.stringContaining("Site name"),
    ]);

    click(commandItem("Site name"));

    expect(view.querySelector('[data-testid="value"]')?.textContent).toBe(
      "Hi {{ settings.siteName }}",
    );
    expect(popover()).toBeNull();
  });

  it("filters as the typeahead query is typed", () => {
    const view = mount(<TextInputHarness />);
    const input = view.querySelector<HTMLInputElement>("#probe")!;

    typeInto(input, "Hi {{ site");
    const search = popover()!.querySelector<HTMLInputElement>(
      'input[aria-label="Search dynamic values"]',
    )!;

    expect(search.value).toBe("site");
    expect(commandItems()).toHaveLength(1);
    expect(commandItems()[0]?.textContent).toContain("Site name");
  });

  it("warns about hand-typed tokens outside the registry without blocking input", () => {
    const view = mount(<TextInputHarness initial="{{ post.titl }}" />);

    expect(view.textContent).toContain("{{ post.titl }}");
    expect(view.textContent).toContain("Unrecognized token");
    expect(view.textContent).toContain("renders as literal text");
  });

  it("replaces a whole value with one URL source in target mode", () => {
    const onDynamicSource = vi.fn();
    const view = mount(
      <TextInputHarness
        initial="https://example.com/"
        dynamic="url"
        onDynamicSource={onDynamicSource}
      />,
    );

    click(dynamicButton(view));

    expect(commandItems().map((item) => item.textContent)).toEqual([
      expect.stringContaining("Post URL"),
      expect.stringContaining("Site URL"),
    ]);

    click(commandItem("Post URL"));

    expect(onDynamicSource).toHaveBeenCalledWith("post.url");
    expect(view.querySelector('[data-testid="value"]')?.textContent).toBe(
      "https://example.com/",
    );
  });

  it("groups compatible sources by context in display order", () => {
    const groupedSources: DynamicPickerSource[] = [
      { key: "settings.siteName", label: "Site name", group: "Site", category: "text", preview: "Site" },
      { key: "category.title", label: "Category title", group: "Category", category: "text", preview: "Category" },
      { key: "product.title", label: "Product title", group: "Product", category: "text", preview: "Product" },
      { key: "post.title", label: "Title", group: "Post", category: "text", preview: "Post" },
      { key: "post.url", label: "Post URL", group: "Post", category: "url", preview: "/post/" },
    ];
    const view = mount(<TextInputHarness />, {
      dynamicValues: { sources: groupedSources },
    });

    click(dynamicButton(view));

    const headings = Array.from(
      popover()!.querySelectorAll("[cmdk-group-heading]"),
    ).map((heading) => heading.textContent);
    expect(headings).toEqual(["Post", "Product", "Category", "Site"]);
    expect(commandItems().map((item) => item.textContent)).toEqual([
      expect.stringContaining("Title"),
      expect.stringContaining("Product title"),
      expect.stringContaining("Category title"),
      expect.stringContaining("Site name"),
    ]);
  });

  it("offers the same picker in a multiline text field", () => {
    function TextareaHarness() {
      const [value, setValue] = useState("Note ");
      return (
        <>
          <DynamicTextarea
            name="note"
            value={value}
            onChange={setValue}
            rows={2}
          />
          <output data-testid="value">{value}</output>
        </>
      );
    }

    const view = mount(<TextareaHarness />);
    const textarea = view.querySelector<HTMLTextAreaElement>("#note")!;
    textarea.focus();
    textarea.setSelectionRange(5, 5);
    click(dynamicButton(view));

    expect(popover()).not.toBeNull();
    click(commandItem("Title"));

    expect(view.querySelector('[data-testid="value"]')?.textContent).toBe(
      "Note {{ post.title }}",
    );
  });

  it("keeps the plain input when the field opts out of dynamic values", () => {
    const view = mount(
      <DynamicTextInput
        name="probe"
        value="Plain"
        onChange={() => undefined}
        dynamic={false}
      />,
    );

    expect(dynamicButton(view)).toBeNull();
    expect(view.querySelector("#probe")).not.toBeNull();
  });
});

function ImageHarness({
  initial,
  onChange,
}: {
  initial?: ImageFieldValue;
  onChange?: (value: ImageFieldValue) => void;
}) {
  const [value, setValue] = useState<ImageFieldValue | undefined>(initial);
  const field = ImageField as CustomField<ImageFieldValue | undefined>;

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

describe("whole-value image field", () => {
  it("replaces the image with a chosen source, shows the chip, and returns to static", () => {
    const onChange = vi.fn();
    const view = mount(<ImageHarness onChange={onChange} />);

    click(dynamicButton(view));
    expect(popover()!.textContent).not.toContain("Site name");
    expect(popover()!.textContent).toContain("Cover image");

    click(commandItem("Cover image"));

    expect(onChange).toHaveBeenLastCalledWith({
      kind: "dynamic",
      sourceKey: "post.cover",
    });
    expect(view.textContent).toContain("Dynamic · Cover image");
    expect(view.querySelector<HTMLImageElement>("img")?.getAttribute("src")).toBe(
      "/media/cover.jpg",
    );
    expect(view.querySelector("input#src")).toBeNull();

    click(
      Array.from(view.querySelectorAll("button")).find((button) =>
        button.textContent?.includes("Use custom image"),
      ),
    );

    expect(onChange).toHaveBeenLastCalledWith({});
    expect(view.textContent).toContain("Choose from Media");
    expect(view.textContent).not.toContain("Dynamic · Cover image");
  });

  it("lets the author change the source and keeps the sample preview", () => {
    const onChange = vi.fn();
    const view = mount(
      <ImageHarness
        initial={{ kind: "dynamic", sourceKey: "post.cover" }}
        onChange={onChange}
      />,
    );

    const change = Array.from(view.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Change source"),
    );
    click(change);
    click(commandItem("Cover image"));

    expect(onChange).toHaveBeenLastCalledWith({
      kind: "dynamic",
      sourceKey: "post.cover",
    });
  });
});

function LinkHarness({
  initial,
  onUpdate,
}: {
  initial: LinkValue;
  onUpdate?: (value: LinkValue) => void;
}) {
  const [value, setValue] = useState<LinkValue>(initial);

  return (
    <LinkView
      state={value}
      onUpdate={(next) => {
        setValue(next);
        onUpdate?.(next);
      }}
    />
  );
}

describe("whole-value link target", () => {
  it("switches a static link to one URL source, shows the chip, and back", () => {
    const onUpdate = vi.fn();
    const view = mount(
      <LinkHarness
        initial={{
          type: "external",
          url: "https://example.com/",
          label: "Read {{ post.title }}",
        }}
        onUpdate={onUpdate}
      />,
    );

    const urlField = view.querySelector("#url")!.closest('[data-slot="input-group"]')!;
    click(dynamicButton(urlField));

    expect(commandItems().map((item) => item.textContent)).toEqual([
      expect.stringContaining("Post URL"),
      expect.stringContaining("Site URL"),
    ]);
    click(commandItem("Post URL"));

    expect(onUpdate).toHaveBeenLastCalledWith({
      type: "dynamic",
      sourceKey: "post.url",
      label: "Read {{ post.title }}",
    });
    expect(view.textContent).toContain("Post URL");
    expect(view.textContent).toContain("/the-shining/");
    expect(view.querySelector('[data-dynamic-link="post.url"]')).not.toBeNull();

    click(
      view.querySelector<HTMLButtonElement>(
        'button[aria-label="Use static link"]',
      ),
    );
    expect(onUpdate).toHaveBeenLastCalledWith({
      type: "external",
      url: "",
      label: "Read {{ post.title }}",
    });
  });

  it("does not store or resolve tokens in a static link target", () => {
    const onUpdate = vi.fn();
    const view = mount(
      <LinkHarness
        initial={{ type: "external", url: "https://example.com/" }}
        onUpdate={onUpdate}
      />,
    );
    const urlField = view.querySelector<HTMLInputElement>("#url")!;

    typeInto(urlField, "{{ post.url }}");

    expect(onUpdate).not.toHaveBeenCalled();
    expect(view.textContent).not.toContain("→");
  });

  it("offers the URL picker beside a non-external destination too", () => {
    const onUpdate = vi.fn();
    const view = mount(
      <LinkHarness
        initial={{ type: "post", postId: "post-1", label: "Read" }}
        onUpdate={onUpdate}
      />,
    );

    click(
      view.querySelector<HTMLButtonElement>(
        'button[aria-label="Use dynamic link target"]',
      ),
    );
    click(commandItem("Post URL"));

    expect(onUpdate).toHaveBeenLastCalledWith({
      type: "dynamic",
      sourceKey: "post.url",
      label: "Read",
    });
  });
});

function ButtonHarness({
  initial,
  onChange,
}: {
  initial: ButtonContentProps;
  onChange?: (value: ButtonContentProps) => void;
}) {
  const [value, setValue] = useState<ButtonContentProps>(initial);
  const field = ButtonContentField as CustomField<ButtonContentProps | undefined>;

  return field.render({
    field,
    name: "button",
    id: "button",
    value,
    onChange: (next) => {
      const normalized = next ?? {};
      setValue(normalized);
      onChange?.(normalized);
    },
  });
}

describe("normal page canvas preview", () => {
  it("resolves settings tokens and whole-value settings sources through the shared preview wrapper", () => {
    const editorConfig = gateEditorConfig(pageConfig);
    const values = {
      "settings.siteName": dynamicTextSource("Pictures Writers"),
      "settings.logoUrl": dynamicImageSource({
        src: "/media/logo.png",
        alt: "Pictures Writers",
      }),
    };
    const puck = {
      renderDropZone: () => null,
      metadata: { dynamicValues: { values } },
      isEditing: true,
      dragRef: null,
    };
    const ButtonRender = editorConfig.components.Button.render as unknown as (
      props: Record<string, unknown>,
    ) => ReactElement;

    const buttonMarkup = renderToStaticMarkup(
      ButtonRender({
        id: "button",
        button: {
          link: {
            type: "external",
            url: "/about/",
            label: "Visit {{ settings.siteName }}",
          },
        },
        puck,
      }),
    );
    expect(buttonMarkup).toContain("Visit Pictures Writers");

    const ImageRender = editorConfig.components.Image.render as unknown as (
      props: Record<string, unknown>,
    ) => ReactElement;
    const imageMarkup = renderToStaticMarkup(
      ImageRender({
        id: "image",
        image: { kind: "dynamic", sourceKey: "settings.logoUrl" },
        puck,
      }),
    );
    expect(imageMarkup).toContain("/media/logo.png");
  });
});

describe("text fields mix free text and tokens", () => {
  it("inserts a dynamic value into a Button label without dropping its target", () => {
    const onChange = vi.fn();
    const view = mount(
      <ButtonHarness
        initial={{
          link: { type: "external", url: "https://example.com/", label: "Read " },
        }}
        onChange={onChange}
      />,
    );
    const text = view.querySelector<HTMLInputElement>("#text")!;
    text.focus();
    text.setSelectionRange(5, 5);

    click(dynamicButton(text.closest('[data-slot="input-group"]')!));
    click(commandItem("Title"));

    expect(onChange).toHaveBeenLastCalledWith({
      link: {
        type: "external",
        url: "https://example.com/",
        label: "Read {{ post.title }}",
      },
    });
  });
});
