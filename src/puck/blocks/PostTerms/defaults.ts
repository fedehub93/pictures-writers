import type { PostTermsBlockProps, PostTermsTaxonomy } from "./types";

export const POST_TERMS_DEFAULT_TAXONOMY: PostTermsTaxonomy = "tags";
export const POST_TERMS_DEFAULT_LABEL = "Tags";
export const POST_TERMS_DEFAULT_SHOW_ICON = true;

/**
 * The Post terms block starts on Tags with the legacy "Tags" label and the
 * legacy tag icon, matching the hard-coded tag widget.
 */
export const POST_TERMS_DEFAULT_PROPS: PostTermsBlockProps = {
  taxonomy: POST_TERMS_DEFAULT_TAXONOMY,
  label: POST_TERMS_DEFAULT_LABEL,
  showIcon: POST_TERMS_DEFAULT_SHOW_ICON,
};
