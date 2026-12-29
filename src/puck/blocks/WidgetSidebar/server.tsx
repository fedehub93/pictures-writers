import "server-only";

import type { PuckContext } from "@puckeditor/core";
import type { ReactNode } from "react";

import { WidgetType } from "@/generated/prisma";

import { readTemplatePostCategories } from "@/puck/template/metadata";
import {
  isWidgetCategoryMetadata,
  isWidgetPostMetadata,
  isWidgetProductMetadata,
  isWidgetSocialMetadata,
} from "@/type-guards";
import { WidgetCategory } from "@/shared/components/widget/category";
import { WidgetPost } from "@/shared/components/widget/post";
import { WidgetProduct } from "@/shared/components/widget/product";
import { WidgetSearchBox } from "@/shared/components/widget/search-box";
import { WidgetSocial } from "@/shared/components/widget/socials";

import { renderWidgetSidebarFrame } from "./render";
import { loadEnabledSidebarWidgets } from "./snapshot";
import type { WidgetSidebarBlockProps } from "./types";

type WidgetSidebarServerProps = WidgetSidebarBlockProps & {
  puck?: Pick<PuckContext, "dragRef" | "metadata">;
};

/**
 * Server renderer for the Widget sidebar block.
 *
 * The published page queries the enabled `POST_SIDEBAR` widgets here, inside
 * the server render, and renders them through the same legacy widget
 * components the hard-coded post sidebar uses. On a post detail template the
 * viewed post's categories reach the widget-post "current category" filter;
 * other templates render the widgets without a post-category context.
 */
export const WidgetSidebarServer = async ({
  puck,
  ...props
}: WidgetSidebarServerProps) => {
  const postCategories = readTemplatePostCategories(puck?.metadata);
  const widgets = await loadEnabledSidebarWidgets();

  const children: ReactNode[] = [];
  for (const widget of widgets) {
    if (!widget.metadata) continue;

    if (widget.metadata.type === WidgetType.SEARCH_BOX) {
      children.push(<WidgetSearchBox key={widget.id} />);
      continue;
    }
    if (isWidgetPostMetadata(widget.metadata)) {
      children.push(
        <WidgetPost
          key={widget.id}
          label={widget.metadata.label}
          postType={widget.metadata.postType}
          posts={widget.metadata.posts}
          postCategories={postCategories}
          categoryFilter={widget.metadata.categoryFilter}
          categories={widget.metadata.categories}
          limit={widget.metadata.limit}
        />,
      );
      continue;
    }
    if (isWidgetCategoryMetadata(widget.metadata)) {
      children.push(
        <WidgetCategory
          key={widget.id}
          label={widget.metadata.label}
          categoryType={widget.metadata.categoryType}
          limit={widget.metadata.limit}
        />,
      );
      continue;
    }
    if (isWidgetProductMetadata(widget.metadata)) {
      children.push(
        <WidgetProduct
          key={widget.id}
          label={widget.metadata.label}
          productType={widget.metadata.productType}
          products={widget.metadata.products}
          limit={widget.metadata.limit}
        />,
      );
      continue;
    }
    if (isWidgetSocialMetadata(widget.metadata)) {
      children.push(
        <WidgetSocial
          key={widget.id}
          label={widget.metadata.label}
          socials={widget.metadata.socials}
        />,
      );
    }
  }

  return renderWidgetSidebarFrame({
    ...props,
    hasWidgets: children.length > 0,
    children,
    editing: false,
    puck,
  });
};
