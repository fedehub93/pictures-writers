import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { TipTapRendererV2 } from "@/shared/components/tiptap-renderer";

import { readTemplateBody } from "@/puck/template/metadata";

import { renderPostBodyBlock } from "./render";
import type { PostBodyBlockProps } from "./types";

type PostBodyServerProps = PostBodyBlockProps & {
  puck?: Pick<PuckContext, "dragRef" | "metadata">;
};

/**
 * Server renderer for the Content block (registry key `PostBody`).
 *
 * The entity's TipTap body travels in the template render's Puck metadata, so
 * the block renders the viewed entity without querying on the client and stays
 * the only block that knows about the entity body. The editor canvas reads the
 * same metadata snapshot through the block's editor render.
 */
export const PostBodyServer = ({ puck, ...props }: PostBodyServerProps) =>
  renderPostBodyBlock({
    ...props,
    body: readTemplateBody(puck?.metadata),
    renderBody: (body) => <TipTapRendererV2 content={body} />,
    editing: false,
    puck,
  });
