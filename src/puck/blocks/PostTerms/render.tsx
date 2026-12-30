import type { PuckComponent } from "@puckeditor/core";

import { Tag } from "lucide-react";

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
import { InlineSmartLink } from "@/puck/fields/link/ui/inline-link";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";
import { readTemplatePostContext } from "@/puck/template/metadata";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/lib/utils";

import { resolvePostTermsProps } from "./defaults";
import type { PostTermsBlockProps } from "./types";

/**
 * Pure render shared by the template canvas and the public page.
 *
 * The viewed post's tags and categories arrive in Puck metadata from the
 * server template render or the builder sample snapshot; the block never
 * queries. It reproduces the legacy tag widget's label row (optional icon and
 * label) and linked Badge chips at the legacy `/blog/<slug>` address shape.
 * A post with no terms in the chosen taxonomy renders nothing publicly; the
 * canvas keeps a selectable marker in the same case.
 */
export const renderPostTermsBlock: PuckComponent<PostTermsBlockProps> = ({
  taxonomy,
  label,
  showIcon,
  styles,
  animation,
  puck,
}) => {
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
  const editing = puck?.isEditing ?? false;
  const layoutClassName = getLayoutClassNames(layout, { editing });
  const animationClassName = getAnimationClassName(animation);
  const cssId = getLayoutCssId(layout);
  const context = readTemplatePostContext(puck?.metadata);
  const {
    taxonomy: resolvedTaxonomy,
    label: resolvedLabel,
    showIcon: resolvedShowIcon,
  } = resolvePostTermsProps({ taxonomy, label, showIcon });
  const terms =
    resolvedTaxonomy === "categories" ? context.categories : context.tags;
  const showLabel = resolvedLabel.trim().length > 0;

  if (terms.length === 0 && !editing) return <></>;

  const rootProps = {
    id: cssId,
    ref: puck?.dragRef,
    className: cn(
      "block puck-dim puck-typo puck-block-root",
      Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
      layoutClassName,
      animationClassName,
    ),
    style: styleVars,
  };

  if (terms.length === 0) {
    return (
      <div {...rootProps}>
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          Post terms — no terms in this taxonomy.
        </p>
      </div>
    );
  }

  return (
    <div {...rootProps}>
      {/* The label row and chips layout live on the inner wrapper so they
          never compete with the authored box variables on the block root.
          No separator lines or default bottom margin: the author adds a
          Separator block or Spacing when wanted. */}
      <div className="flex w-full py-4">
        {showLabel ? (
          <div className="flex items-center">
            {resolvedShowIcon ? <Tag className="h-4 w-4 mr-2" /> : null}
            <h6 className="mr-4 text-base font-bold leading-3">
              {resolvedLabel}
            </h6>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-x-2 gap-y-2">
          {terms.map((term) => (
            <InlineSmartLink
              key={term.slug}
              link={{
                type: "external",
                url: `/blog/${term.slug}`,
                label: term.title,
              }}
              editing={editing}
              className="text-sm leading-3 text-gray-600"
            >
              <Badge>{term.title}</Badge>
            </InlineSmartLink>
          ))}
        </div>
      </div>
    </div>
  );
};
