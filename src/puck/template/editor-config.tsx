import type { ComponentConfig, Config } from "@puckeditor/core";

import { editorComponentConfigs } from "../config";
import { RootEditor } from "../root";
import { pickComponentConfigs } from "../region/palettes";
import { withTemplateDynamicPreview } from "./preview";

/**
 * Blocks a Page template composes from: the page palette plus the
 * entity-driven blocks (`PostBody`, `ProductGallery`), the collection blocks
 * (`LatestPosts`, `Products`, `Reviews`), which read the page's category
 * context on archive templates, and the template-only `WidgetSidebar`. Every
 * compatible field gains the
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

const templateComponents = pickComponentConfigs(
  TEMPLATE_COMPONENT_NAMES,
  editorComponentConfigs,
);

const previewComponents = Object.fromEntries(
  Object.entries(templateComponents).map(([name, component]) => [
    name,
    withTemplateDynamicPreview(component as ComponentConfig<Record<string, unknown>>),
  ]),
) as Config["components"];

/**
 * Puck editor palette for a Page template.
 *
 * A plain `RootEditor` root, not the page editor root: a template has no site
 * layout preview of its own — it renders inside the entity's page, whose
 * header and footer come from the Site regions, not from the template. Every
 * block resolves its props against the sample entity snapshot the builder
 * page passes through Puck metadata.
 */
export const templateEditorConfig: Config = {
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
      components: ["Button"],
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
