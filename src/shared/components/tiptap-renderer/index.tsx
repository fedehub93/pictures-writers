import { TiptapContent } from "@/types";

import { ProductRenderer } from "./extensions/product/ui/product-renderer";
import { TipTapContentRenderer } from "./render";

type Props = {
  content: TiptapContent;
  preview?: boolean;
};

/**
 * Public TipTap renderer: the shared content renderer with the server-only
 * product card injected. Client-side callers use `TipTapContentRenderer`
 * directly so no server query enters their graph.
 */
const TipTapRendererV2 = ({ content, preview = false }: Props) => {
  return (
    <TipTapContentRenderer
      content={content}
      renderProduct={(node) => <ProductRenderer node={node} />}
    />
  );
};

export { TipTapRendererV2 };
