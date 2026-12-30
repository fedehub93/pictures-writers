import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { readTemplateGallery } from "@/puck/template/metadata";

import { renderProductGalleryBlock } from "./render";
import type { ProductGalleryBlockProps } from "./types";

type ProductGalleryServerProps = ProductGalleryBlockProps & {
  puck?: Pick<PuckContext, "dragRef" | "metadata">;
};

/**
 * Server renderer for the Product gallery block.
 *
 * The product's gallery travels in the template render's Puck metadata, so
 * the block renders the viewed product without querying on the client and
 * mirrors the Content block boundary. The editor canvas reads the same metadata
 * snapshot through the block's editor render.
 */
export const ProductGalleryServer = ({
  puck,
  ...props
}: ProductGalleryServerProps) =>
  renderProductGalleryBlock({
    ...props,
    gallery: readTemplateGallery(puck?.metadata),
    editing: false,
    puck,
  });
