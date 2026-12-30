import type { ReactNode } from "react";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";

import { WidgetCategoryView } from "@/shared/components/widget/category-view";
import { WidgetPostView } from "@/shared/components/widget/post-view";
import { WidgetProductView } from "@/shared/components/widget/product-view";
import { WidgetSearchBox } from "@/shared/components/widget/search-box";
import { WidgetSocialView } from "@/shared/components/widget/socials-view";
import { cn } from "@/shared/lib/utils";

import { StickyRoot } from "./sticky-root";
import type { BlockDragRef } from "@/puck/types";

import type {
  SidebarWidgetSnapshot,
  WidgetSidebarBlockProps,
  WidgetSidebarRenderProps,
} from "./types";

function renderWidget(widget: SidebarWidgetSnapshot): ReactNode {
  switch (widget.kind) {
    case "search":
      return <WidgetSearchBox key={widget.id} />;
    case "post":
      return (
        <WidgetPostView key={widget.id} label={widget.label} posts={widget.posts} />
      );
    case "category":
      return (
        <WidgetCategoryView
          key={widget.id}
          label={widget.label}
          categories={widget.categories}
        />
      );
    case "product":
      return (
        <WidgetProductView
          key={widget.id}
          label={widget.label}
          products={widget.products}
        />
      );
    case "social":
      return (
        <WidgetSocialView
          key={widget.id}
          label={widget.label}
          socials={widget.socials}
          contactEmail={widget.contactEmail}
        />
      );
  }
}

type WidgetSidebarFrameProps = WidgetSidebarBlockProps & {
  hasWidgets: boolean;
  children?: ReactNode;
  editing?: boolean;
  puck?: {
    dragRef?: BlockDragRef;
  };
};

/**
 * The shared block frame: authored styles, animation, CSS ID, sticky root by
 * default and the canvas-only empty marker. The public server entry fills it
 * with the legacy widget components; the canvas fills it with the snapshot
 * views through `renderWidgetSidebarBlock`.
 */
export const renderWidgetSidebarFrame = ({
  hasWidgets,
  children,
  editing,
  puck,
  styles,
  animation,
  sticky = true,
}: WidgetSidebarFrameProps): ReactNode => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const decorationVars = {
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
  };
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
    ...decorationVars,
  };

  if (!hasWidgets && !editing) return null;

  const rootProps = {
    id: getLayoutCssId(layout),
    className: cn(
      "block puck-dim puck-typo puck-block-root",
      Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
      getLayoutClassNames(layout, { editing }),
      getAnimationClassName(animation),
    ),
    style: styleVars,
  };
  const content = !hasWidgets ? (
    <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
      Widget sidebar — no widgets enabled.
    </p>
  ) : (
    <div className="flex flex-col gap-y-4">{children}</div>
  );

  return sticky ? (
    <StickyRoot {...rootProps} rootRef={puck?.dragRef} editing={editing}>
      {content}
    </StickyRoot>
  ) : (
    <div {...rootProps} ref={puck?.dragRef}>
      {content}
    </div>
  );
};

/**
 * Pure render for the editor canvas and render tests.
 *
 * The block has no authored content: it renders the enabled `POST_SIDEBAR`
 * widget snapshot through the same views the legacy post sidebar renders, in
 * editorial order, wrapped by default in the legacy sticky container. An
 * empty sidebar renders nothing publicly and keeps a selectable marker in the
 * canvas.
 */
export const renderWidgetSidebarBlock = ({
  widgets,
  editing,
  puck,
  styles,
  animation,
  sticky = true,
}: WidgetSidebarRenderProps): ReactNode =>
  renderWidgetSidebarFrame({
    hasWidgets: widgets.length > 0,
    children: widgets.map(renderWidget),
    editing,
    puck,
    styles,
    animation,
    sticky,
  });
