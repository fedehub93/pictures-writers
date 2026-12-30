import type { ComponentConfig, Config } from "@puckeditor/core";

import type { TemplatePageTypeValue } from "@/modules/templates/registry";
import {
  editorComponentConfigs,
  siteLayoutEditorConfigs,
} from "../config";
import { createPageEditorRoot } from "../root/page-editor";
import { pickComponentConfigs } from "../region/palettes";
import { withTemplateDynamicPreview } from "./preview";

/**
 * Blocks a Page template composes from: the shared template blocks plus the
 * per-page-type blocks. Every template offers the entity body (`PostBody`,
 * labelled Content), the shared collection blocks (`LatestPosts`, `Reviews`),
 * which read the page's category context on archive templates, and the
 * template-only `WidgetSidebar`. A page type then adds only the blocks that
 * make sense for its entity context:
 * - `POST_DETAIL` adds `PostTerms`, `AuthorBox` and `Newsletter` in Dynamic;
 * - `PRODUCT_DETAIL` adds `ProductGallery` and `Products` in Dynamic and the
 *   generic `ActionButton` in Actions;
 * - the archive templates add `Products` in Dynamic.
 * Every compatible field gains the dynamic-value picker from the picker
 * catalog the builder passes through Puck metadata, and each block previews
 * its props against the sample entity.
 *
 * `categories` is the author-facing palette; `components` is the document
 * vocabulary. Every template block that could exist in a stored template
 * stays in `components` even when its palette no longer offers it, so an old
 * template document keeps rendering in the editor canvas.
 */
/** Blocks every template palette groups under its Dynamic category. */
const TEMPLATE_DYNAMIC_COMPONENTS = [
  "PostBody",
  "LatestPosts",
  "Reviews",
  "WidgetSidebar",
] as const;

/**
 * Blocks registered in every template editor's component map because earlier
 * template palettes offered them on every page type. Their palette membership
 * is now per page type, but stored documents may still contain them.
 */
const RETAINED_TEMPLATE_COMPONENTS = ["ProductGallery", "Products"] as const;

/** The shared template palette: base blocks plus the shared Dynamic blocks. */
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
    ...RETAINED_TEMPLATE_COMPONENTS,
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
    root: createPageEditorRoot(siteLayoutEditorConfigs),
  };
}

const TEMPLATE_EDITOR_CONFIGS: Record<TemplatePageTypeValue, Config> = {
  POST_DETAIL: buildTemplateEditorConfig({
    dynamic: ["PostTerms", "AuthorBox", "Newsletter"],
  }),
  PRODUCT_DETAIL: buildTemplateEditorConfig({
    actions: ["ActionButton"],
    dynamic: ["ProductGallery", "Products"],
  }),
  POST_CATEGORY_ARCHIVE: buildTemplateEditorConfig({
    dynamic: ["Products"],
  }),
  PRODUCT_CATEGORY_ARCHIVE: buildTemplateEditorConfig({
    dynamic: ["Products"],
  }),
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
 * The page editor root draws the same read-only Site layout preview around
 * the template content: a templated public page renders inside the shared
 * `(home)` layout, whose header and footer come from the Site regions, so the
 * template canvas shows those regions too (toggle in the builder header,
 * draft/live/default resolution, status chips). Every block resolves its
 * props against the sample entity snapshot the builder page passes through
 * Puck metadata. The editor selects the page type's palette through
 * `getTemplateEditorConfig`; `templateEditorConfig` stays the post detail
 * default for existing callers and tests.
 */
export const templateEditorConfig: Config =
  TEMPLATE_EDITOR_CONFIGS.POST_DETAIL;
