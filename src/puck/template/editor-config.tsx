import type { ComponentConfig, Config } from "@puckeditor/core";

import type { TemplatePageTypeValue } from "@/modules/templates/registry";
import { editorComponentConfigs } from "../config";
import { RootEditor } from "../root";
import { pickComponentConfigs } from "../region/palettes";
import { withTemplateDynamicPreview } from "./preview";

/**
 * Blocks a Page template composes from: the page palette plus the
 * entity-driven blocks (`PostBody`, `ProductGallery`), the collection blocks
 * (`LatestPosts`, `Products`, `Reviews`), which read the page's category
 * context on archive templates, and the template-only `WidgetSidebar`. Product
 * detail templates additionally offer the template-only `ActionButton`, the
 * one generic product action block. Every compatible field gains the
 * dynamic-value picker from the picker catalog the builder passes through Puck
 * metadata, and each block previews its props against the sample entity.
 */
const TEMPLATE_COMPONENT_NAMES = [
  "Container",
  "Separator",
  "Icon",
  "Image",
  "Form",
  "Heading",
  "Text",
  "Button",
  "PostBody",
  "ProductGallery",
  "LatestPosts",
  "Products",
  "Reviews",
  "WidgetSidebar",
] as const;

const PRODUCT_DETAIL_TEMPLATE_COMPONENT_NAMES = [
  ...TEMPLATE_COMPONENT_NAMES,
  "ActionButton",
] as const;

function buildTemplateEditorConfig(
  componentNames: readonly string[],
  options: { includesProductActions?: boolean } = {},
): Config {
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
        components: options.includesProductActions
          ? ["Button", "ActionButton"]
          : ["Button"],
      },
      dynamic: {
        title: "Dynamic",
        components: [
          "PostBody",
          "ProductGallery",
          "LatestPosts",
          "Products",
          "Reviews",
          "WidgetSidebar",
        ],
      },
    },
    components: previewComponents,
    root: RootEditor,
  };
}

const TEMPLATE_EDITOR_CONFIGS: Record<TemplatePageTypeValue, Config> = {
  POST_DETAIL: buildTemplateEditorConfig(TEMPLATE_COMPONENT_NAMES),
  PRODUCT_DETAIL: buildTemplateEditorConfig(
    PRODUCT_DETAIL_TEMPLATE_COMPONENT_NAMES,
    { includesProductActions: true },
  ),
  POST_CATEGORY_ARCHIVE: buildTemplateEditorConfig(TEMPLATE_COMPONENT_NAMES),
  PRODUCT_CATEGORY_ARCHIVE: buildTemplateEditorConfig(TEMPLATE_COMPONENT_NAMES),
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
 * non-product default for existing callers and tests.
 */
export const templateEditorConfig: Config =
  TEMPLATE_EDITOR_CONFIGS.POST_DETAIL;
