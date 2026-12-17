import Image from "next/image";

import { MEDIA_IMAGE_DEFAULT_QUALITY } from "@/modules/media/lib/image-ladder.mjs";
import { cn } from "@/shared/lib/utils";
import type { ImageProps } from "@/puck/fields/image";
import { pickDisplayVars } from "@/puck/fields/layout/get-layout-vars";
import type { BlockDragRef } from "@/puck/types";
import { getInertAnchorProps } from "@/puck/utils/inert-anchor";

const PLACEHOLDER_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect fill='%23f3f4f6' width='400' height='300'/%3E%3Ctext x='50%25' y='50%25' font-family='system-ui' font-size='16' fill='%239ca3af' text-anchor='middle' dominant-baseline='middle'%3ENo image selected%3C/text%3E%3C/svg%3E";

const isPositiveDimension = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * Image block UI.
 *
 * `Size` describes the box of the block, `Spacing` the space around and inside
 * it, and `Decoration` styles the picture inside it. The box used to be
 * hard-coded to `w-full` and only the `<img>` carried the authored width: on
 * the public page that made an inline image claim a whole flex row and squeeze
 * its siblings, while the editor canvas hid the problem behind Puck's per-block
 * wrapper.
 */
export const ImageBlockUi = ({
  image,
  layoutVars,
  sizeVars,
  spacingVars,
  decorationVars,
  layoutClassName,
  animationClassName,
  cssId,
  sizes,
  editing,
  dragRef,
}: {
  image?: ImageProps;
  layoutVars: Record<string, string>;
  sizeVars: Record<string, string>;
  spacingVars: Record<string, string>;
  decorationVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** The derived `sizes` hint for the responsive image path. */
  sizes: string;
  /** Editor-only: the canvas keeps the anchor but cancels its navigation. */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
}) => {
  const imgData = {
    src: image?.src || PLACEHOLDER_IMAGE,
    alt: image?.alt || "Image",
    href: image?.href || "",
    objectFit: image?.objectFit || "cover",
    loading: image?.loading || "lazy",
  };

  const responsiveImage =
    image?.src &&
    isPositiveDimension(image.width) &&
    isPositiveDimension(image.height)
      ? { src: image.src, width: image.width, height: image.height }
      : null;

  const imageClassName = "puck-deco block h-full w-full";
  const imageStyle = {
    objectFit: imgData.objectFit,
    ...decorationVars,
  };

  const ImageContent = responsiveImage ? (
    <Image
      src={responsiveImage.src}
      alt={imgData.alt}
      width={responsiveImage.width}
      height={responsiveImage.height}
      loading={imgData.loading}
      sizes={sizes}
      quality={MEDIA_IMAGE_DEFAULT_QUALITY}
      className={imageClassName}
      style={imageStyle}
      fetchPriority={imgData.loading === "eager" ? "high" : undefined}
      {...(image?.blurDataURL
        ? { placeholder: "blur" as const, blurDataURL: image.blurDataURL }
        : {})}
    />
  ) : (
    <img
      src={imgData.src}
      alt={imgData.alt}
      loading={imgData.loading}
      className={imageClassName}
      style={imageStyle}
    />
  );

  const rootClassName = cn(
    "puck-dim puck-block-root",
    layoutClassName,
    animationClassName,
  );
  const rootStyle = {
    ...pickDisplayVars(layoutVars),
    ...sizeVars,
    ...spacingVars,
  };
  // A linked image renders as an anchor block root, so the canvas has to cancel
  // its navigation exactly like a Button block.
  const inertAnchorHandlers = getInertAnchorProps(editing);

  return (
    <>
      {imgData.href ? (
        // The anchor is the block root, so it is what the editor selects; the
        // ref must not move to the `<img>` inside it.
        <a
          id={cssId}
          ref={dragRef}
          href={imgData.href}
          className={cn("block", rootClassName)}
          style={rootStyle}
          {...inertAnchorHandlers}
        >
          {ImageContent}
        </a>
      ) : (
        <div
          id={cssId}
          ref={dragRef}
          className={rootClassName}
          style={rootStyle}
        >
          {ImageContent}
        </div>
      )}
    </>
  );
};
