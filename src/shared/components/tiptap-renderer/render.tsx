import type { ReactNode } from "react";

import { renderToReactElement } from "@tiptap/static-renderer";
import type { Node } from "@tiptap/pm/model";

import { TiptapContent } from "@/types";

import { tiptapContentExtensions } from "./extensions";
import { TableContentRenderer } from "./extensions/table-content/ui/table-content-renderer";

import { InfoBoxRenderer } from "./extensions/info-box/ui/info-box-renderer";
import { ImageRenderer } from "./extensions/image/ui/image-renderer";
import { LinkRenderer } from "./extensions/link/ui/link-renderer";
import { AdItemRenderer } from "./extensions/ads/ui/ad-item-renderer";
import { YouTubeFacade } from "./extensions/youtube/ui/youtube-facade";

type ContentRendererProps = {
  content: TiptapContent;
  /**
   * How to render a TipTap `product` node. The public server renderer injects
   * the database-backed product card; the editor canvas (which must stay free
   * of server imports) gets the inert placeholder instead.
   */
  renderProduct?: (node: Node) => ReactNode;
};

/**
 * The TipTap document renderer without any server-only node implementation.
 *
 * The public wrapper in `./index.tsx` supplies the product card renderer; the
 * editor canvas imports this module directly so the Puck client graph never
 * pulls a database query into the browser bundle.
 */
export const TipTapContentRenderer = ({
  content,
  renderProduct,
}: ContentRendererProps) => {
  if (!content || typeof content === "string") return content;

  const output = renderToReactElement({
    content,
    extensions: tiptapContentExtensions,
    options: {
      markMapping: {
        link: ({ children, mark }) => {
          return <LinkRenderer mark={mark}>{children}</LinkRenderer>;
        },
      },
      nodeMapping: {
        infobox: ({ node, children }) => {
          return <InfoBoxRenderer node={node}>{children}</InfoBoxRenderer>;
        },
        tablecontent: ({ node, children }) => {
          return (
            <TableContentRenderer node={node}>{children}</TableContentRenderer>
          );
        },
        product: ({ node }) =>
          renderProduct ? (
            renderProduct(node)
          ) : (
            <div data-tiptap-product={String(node.attrs.productRootId ?? "")} />
          ),
        image: ({ node }) => {
          return <ImageRenderer node={node} />;
        },
        youtube: ({ node }) => {
          return <YouTubeFacade src={node.attrs.src} start={node.attrs.start} />;
        },
        adBlock: ({ node }) => {
          return (
            <AdItemRenderer
              imageSrc={node.attrs.src}
              title={node.attrs.title}
              description={node.attrs.description}
              href={node.attrs.url}
            />
          );
        },
      },
    },
  });

  return (
    <div className="prose md:prose-md lg:prose-lg max-w-full">{output}</div>
  );
};
