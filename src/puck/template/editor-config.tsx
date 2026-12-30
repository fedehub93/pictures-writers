import type { ComponentConfig, Config } from "@puckeditor/core";

import type { TemplatePageTypeValue } from "@/modules/templates/registry";
import { editorComponentConfigs } from "../config";
import { RootEditor } from "../root";
import { pickComponentConfigs } from "../region/palettes";
import { withTemplateDynamicPreview } from "./preview";

/**
 * Blocks a Page template composes from: the page palette's shared blocks plus
 * the entity-driven blocks (`PostBody`, `ProductGallery`), the collection
 * blocks (`LatestPosts`, `Products`, `Reviews`), which read the page's
 * category context on archive templates, and the template-only `WidgetSidebar`.
 * A page type derives its own palette from this shared one by adding its
 * page-type-only blocks: post detail templates add `PostTerms`, `AuthorBox`
 * and `Newsletter` in the Dynamic category, and product detail templates add
 * the generic `ActionButton` in Actions. Every compatible field gains the dynamic-value picker from the
 * picker catalog the builder passes through Puck metadata, and each block
 * previews its props against the sample entity.
 */
/** Blocks the shared template palette groups under its Dynamic category. */
const TEMPLATE_DYNAMIC_COMPONENTS = [
  "PostBody",
  "ProductGallery",
  "LatestPosts",
  "Products",
  "Reviews",
  "WidgetSidebar",
] as const;

/** The shared template palette: base blocks plus the Dynamic category. */
const TEMPLATE_COMPONENT_NAMES = [
  "Container",
  "Separator",
  "Icon",
  "Image",
  "Form",
  "Heading",
  "Text",
  "Button",
  ...TEMPLATE_DYNAMIC_COMPONENTS,
] as const;

type TemplatePaletteExtras = {
  /** Page-type-only blocks added to the Actions category. */
  actions?: readonly string[];
  /** Page-type-only blocks added to the Dynamic category. */
  dynamic?: readonly string[];
};

function buildTemplateEditorConfig(
  extras: TemplatePaletteExtras = {},
): Config {
  const actions = extras.actions ?? [];
  const dynamic = extras.dynamic ?? [];
  const componentNames = [
    ...TEMPLATE_COMPONENT_NAMES,
    ...actions,
    ...dynamic,
  ];
  const components = pickComponentConfigs(
    componentNames,
    editorComponentConfigs,
  );
  const previewComponents = Object.fromEntries(
    Object.entries(components).map(([name, component]) => [
      name,
      withTemplateDynamicPreview(
        component as ComponentConfig<Record<string, unknown>>,
      ),
    ]),
  ) as Config["components"];

  return {
    categories: {
      layout: {
        title: "Layout",
        components: ["Container"],
      },
      basic: {
        title: "Basic",
        components: ["Icon", "Image", "Form", "Separator"],
      },
      typography: {
        title: "Typography",
        components: ["Heading", "Text"],
      },
      actions: {
        title: "Actions",
        components: ["Button", ...actions],
      },
      dynamic: {
        title: "Dynamic",
        components: [...TEMPLATE_DYNAMIC_COMPONENTS, ...dynamic],
      },
    },
    components: previewComponents,
    root: RootEditor,
  };
}

const TEMPLATE_EDITOR_CONFIGS: Record<TemplatePageTypeValue, Config> = {
  POST_DETAIL: buildTemplateEditorConfig({
    dynamic: ["PostTerms", "AuthorBox", "Newsletter"],
  }),
  PRODUCT_DETAIL: buildTemplateEditorConfig({ actions: ["ActionButton"] }),
  POST_CATEGORY_ARCHIVE: buildTemplateEditorConfig(),
  PRODUCT_CATEGORY_ARCHIVE: buildTemplateEditorConfig(),
};

/** The template palette for one page type. */
export function getTemplateEditorConfig(
  pageType: TemplatePageTypeValue,
): Config {
  return TEMPLATE_EDITOR_CONFIGS[pageType];
}

/**
 * Puck editor palette for a Page template.
 *
 * A plain `RootEditor` root, not the page editor root: a template has no site
 * layout preview of its own — it renders inside the entity's page, whose
 * header and footer come from the Site regions, not from the template. Every
 * block resolves its props against the sample entity snapshot the builder
 * page passes through Puck metadata. The editor selects the page type's
 * palette through `getTemplateEditorConfig`; `templateEditorConfig` stays the
 * post detail default for existing callers and tests.
 */
export const templateEditorConfig: Config =
  TEMPLATE_EDITOR_CONFIGS.POST_DETAIL;
