import type { TemplatePageTypeValue } from "./registry";

/**
 * Puck document stored for a freshly created template. The persisted first
 * draft starts empty: the editor composes from the template palette.
 */
export const EMPTY_PUCK_DATA = { root: {}, content: [] };

/**
 * Backoffice presentation of each page type: the label the admin section and
 * the sidebar show, and the description that tells the editor which pages the
 * type covers. Derived from the registry's page types, never user-defined.
 */
export const PAGE_TYPE_LABELS: Record<
  TemplatePageTypeValue,
  { title: string; description: string }
> = {
  POST_DETAIL: {
    title: "Post detail",
    description:
      "Renders every blog post. Unassigned posts keep the built-in view.",
  },
  PRODUCT_DETAIL: {
    title: "Product detail",
    description:
      "Renders every shop product. Unassigned products keep the built-in view.",
  },
  POST_CATEGORY_ARCHIVE: {
    title: "Post category archive",
    description:
      "Renders a blog category's listing page when that category has an override.",
  },
  PRODUCT_CATEGORY_ARCHIVE: {
    title: "Product category archive",
    description:
      "Renders a shop category's listing page when that category has an override.",
  },
};
