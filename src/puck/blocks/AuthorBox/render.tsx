import type { PuckComponent } from "@puckeditor/core";

import Image from "next/image";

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
import { resolveStyleGroups, type PuckStyles } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";
import {
  readTemplatePostContext,
  type TemplatePostAuthor,
} from "@/puck/template/metadata";
import { cn } from "@/shared/lib/utils";

import { getAuthorBoxHeading, resolveAuthorBoxProps } from "./defaults";
import type { AuthorBoxBlockProps } from "./types";

function formatAuthorName(author: TemplatePostAuthor): string {
  return [author.firstName, author.lastName]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" ");
}

function hasAuthoredTextTransform(styles: PuckStyles | undefined): boolean {
  const responsiveValues = [
    styles?.base?.typography,
    styles?.states?.hover?.typography?.values,
  ];

  return responsiveValues.some(
    (values) =>
      values &&
      Object.values(values).some((value) => Boolean(value?.textTransform)),
  );
}

/**
 * Pure render shared by the template canvas and the public page.
 *
 * The viewed post's authors arrive in Puck metadata from the server template
 * render or the builder sample snapshot; the block never queries. It
 * reproduces the legacy author box: the automatic singular/plural heading,
 * each author with the circular grayscale avatar frame, name and biography in
 * editorial order. A post with no authors renders nothing publicly; the canvas
 * keeps a selectable marker in the same case.
 */
export const renderAuthorBoxBlock: PuckComponent<AuthorBoxBlockProps> = ({
  label,
  showAvatar,
  showBio,
  avatarLayout,
  styles,
  animation,
  puck,
}) => {
  const { layout: layoutStyle, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const decorationVars = {
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
  };
  const styleVars = {
    ...getLayoutVars(layoutStyle),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
    ...decorationVars,
  };
  const editing = puck?.isEditing ?? false;
  const layoutClassName = getLayoutClassNames(layoutStyle, { editing });
  const animationClassName = getAnimationClassName(animation);
  const cssId = getLayoutCssId(layoutStyle);
  const context = readTemplatePostContext(puck?.metadata);
  const authors = context.authors;
  const resolved = resolveAuthorBoxProps({
    label,
    showAvatar,
    showBio,
    avatarLayout,
  });

  if (authors.length === 0 && !editing) return <></>;

  const rootProps = {
    id: cssId,
    ref: puck?.dragRef,
    className: cn(
      "block puck-dim puck-typo puck-block-root",
      !hasAuthoredTextTransform(styles)
        ? "puck-author-box-root--inherit-transform"
        : undefined,
      Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
      layoutClassName,
      animationClassName,
    ),
    style: styleVars,
  };

  if (authors.length === 0) {
    return (
      <div {...rootProps}>
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          Author box — no authors.
        </p>
      </div>
    );
  }

  const heading = getAuthorBoxHeading(authors.length, resolved.label);

  return (
    <div {...rootProps}>
      <div className="flex flex-col gap-y-6">
        {/* The legacy heading starts uppercase; puck-base.css lets an authored
            Typography Text transform override that default at every rung and
            state while the class keeps the legacy look without JavaScript. */}
        <div className="puck-author-box-heading text-xl font-extrabold uppercase">
          {heading}
        </div>
        {authors.map((author, index) => {
          const avatarUrl =
            resolved.showAvatar && author.imageUrl?.trim()
              ? author.imageUrl
              : null;
          const bio =
            resolved.showBio && author.bio?.trim() ? author.bio : null;
          const name = formatAuthorName(author);

          return (
            <div
              key={`${name}-${index}`}
              className={cn(
                "puck-author-box-author relative flex flex-col items-center gap-y-4",
                resolved.avatarLayout === "avatar-left" ? "md:flex-row" : null,
              )}
            >
              {avatarUrl ? (
                <div className="relative w-40 min-w-40 grayscale border-4 aspect-square rounded-full overflow-hidden">
                  <Image
                    src={avatarUrl}
                    alt="Profile image"
                    className="object-cover"
                    width={400}
                    height={400}
                    quality={75}
                    style={{ height: "100%", width: "auto" }}
                  />
                </div>
              ) : null}
              <div className="my-auto p-3 pt-0">
                {name ? (
                  <p className="mb-4 text-xl font-semibold">{name}</p>
                ) : null}
                {bio ? (
                  <p className="puck-author-box-bio author__bio static flex text-justify text-xs text-gray-600 md:text-sm">
                    {bio}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
