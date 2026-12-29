import type { ComponentConfig, Config } from "@puckeditor/core";

import { editorComponentConfigs } from "../config";
import { RootEditor } from "../root";
import { pickComponentConfigs } from "../region/palettes";
import { withTemplateDynamicPreview } from "./preview";

/**
 * Blocks a Page template composes from: the page palette minus the dynamic
 * collection blocks (`LatestPosts`, `Reviews`). Those receive the entity's
 * category context with a later ticket, so offering them now would render
 * dead listings. The dynamic-value fields join the same later ticket; v1 is
 * the basic Puck document with resolved canvas previews.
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
      components: ["PostBody"],
    },
  },
  components: previewComponents,
  root: RootEditor,
};
