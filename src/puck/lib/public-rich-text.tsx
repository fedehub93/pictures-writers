import {
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

/**
 * A public-only rich-text value that has already been normalised and
 * serialised through the shared rich-text schema.
 *
 * The public field transform cannot return a wrapper element: the block root
 * has to own the rich-text markup itself (`<div><p>…</p></div>` for Text,
 * phrasing content inside `<hN>` for Heading). It therefore hands this marker
 * to the block's UI, which puts the normalised HTML on the block root through
 * `dangerouslySetInnerHTML`. The editor path never produces the marker, so the
 * canvas keeps its Puck editor wrapper unchanged.
 */
type PublicRichTextHtmlProps = {
  html: string;
};

function PublicRichTextHtml(_props: PublicRichTextHtmlProps) {
  return null;
}

export function createPublicRichTextHtml(
  html: string,
): ReactElement<PublicRichTextHtmlProps> {
  return createElement(PublicRichTextHtml, { html });
}

/** Read the normalised HTML a public transform put on the prop, if any. */
export function getPublicRichTextHtml(content: ReactNode): string | undefined {
  if (
    isValidElement<PublicRichTextHtmlProps>(content) &&
    content.type === PublicRichTextHtml
  ) {
    return content.props.html;
  }

  return undefined;
}
