import type { Config } from "@puckeditor/core";

import { editorComponentConfigs } from "../config";
import { RootEditor } from "../root";
import { pickComponentConfigs } from "../region/palettes";

/**
 * Blocks a Page template composes from: the page palette minus the dynamic
 * collection blocks (`LatestPosts`, `Reviews`). Those receive the entity's
 * category context with a later ticket, so offering them now would render
 * dead listings. The dynamic-value fields and the entity body block join the
 * same later tickets; v1 is the basic Puck document.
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

/**
 * Puck editor palette for a Page template.
 *
 * A plain `RootEditor` root, not the page editor root: a template has no site
 * layout preview of its own — it renders inside the entity's page, whose
 * header and footer come from the Site regions, not from the template.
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
  components: pickComponentConfigs(
    TEMPLATE_COMPONENT_NAMES,
    editorComponentConfigs,
  ),
  root: RootEditor,
};
