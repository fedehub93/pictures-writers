import type { WidgetCategoryViewItem } from "@/shared/components/widget/category-view";
import type { WidgetPostViewItem } from "@/shared/components/widget/post-view";
import type { WidgetProductViewItem } from "@/shared/components/widget/product-view";
import type { WidgetSocialViewItem } from "@/shared/components/widget/socials-view";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { BlockDragRef } from "@/puck/types";

export type SidebarWidgetPost = WidgetPostViewItem;
export type SidebarWidgetCategory = WidgetCategoryViewItem;
export type SidebarWidgetProduct = WidgetProductViewItem;
export type SidebarWidgetSocial = WidgetSocialViewItem;

export type SidebarWidgetSnapshot =
  | { id: string; kind: "search" }
  | { id: string; kind: "post"; label: string; posts: SidebarWidgetPost[] }
  | {
      id: string;
      kind: "category";
      label: string;
      categories: SidebarWidgetCategory[];
    }
  | {
      id: string;
      kind: "product";
      label: string;
      products: SidebarWidgetProduct[];
    }
  | {
      id: string;
      kind: "social";
      label: string;
      socials: SidebarWidgetSocial[];
      contactEmail: string | null;
    };

export type WidgetSidebarBlockProps = {
  styles?: PuckStyles;
  animation?: AnimationValue;
  /**
   * Wraps the widgets in the legacy sticky sidebar container by default
   * (`offsetTop` 100, `offsetBottom` 20). Not an authored field; kept on the
   * props so render tests and callers can observe the legacy default.
   */
  sticky?: boolean;
};

export type WidgetSidebarRenderProps = WidgetSidebarBlockProps & {
  /** Enabled `POST_SIDEBAR` widgets resolved to display data. */
  widgets: SidebarWidgetSnapshot[];
  /** Editor-only: an empty sidebar keeps a selectable marker. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: {
    dragRef?: BlockDragRef;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Guard one metadata snapshot entry so malformed builder metadata degrades. */
export function isSidebarWidgetSnapshot(
  value: unknown,
): value is SidebarWidgetSnapshot {
  if (!isRecord(value)) return false;
  if (typeof value.id !== "string" || typeof value.kind !== "string") {
    return false;
  }

  switch (value.kind) {
    case "search":
      return true;
    case "post":
      return typeof value.label === "string" && Array.isArray(value.posts);
    case "category":
      return (
        typeof value.label === "string" && Array.isArray(value.categories)
      );
    case "product":
      return typeof value.label === "string" && Array.isArray(value.products);
    case "social":
      return (
        typeof value.label === "string" && Array.isArray(value.socials)
      );
    default:
      return false;
  }
}
