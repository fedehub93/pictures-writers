import type {
  PostTermsBlockProps,
  PostTermsTaxonomy,
} from "./types";

export const POST_TERMS_DEFAULT_TAXONOMY = "tags" satisfies PostTermsTaxonomy;
export const POST_TERMS_DEFAULT_LABEL = "Tags";
export const POST_TERMS_DEFAULT_SHOW_ICON = true;

/**
 * The Post terms block starts on Tags with the legacy "Tags" label and the
 * legacy tag icon, matching the hard-coded tag widget.
 */
export const POST_TERMS_DEFAULT_PROPS = {
  taxonomy: POST_TERMS_DEFAULT_TAXONOMY,
  label: POST_TERMS_DEFAULT_LABEL,
  showIcon: POST_TERMS_DEFAULT_SHOW_ICON,
} as const satisfies PostTermsBlockProps;

/** Resolve any stored taxonomy value to the block's two-value vocabulary. */
export function resolvePostTermsTaxonomy(value: unknown): PostTermsTaxonomy {
  return value === "categories"
    ? "categories"
    : POST_TERMS_DEFAULT_PROPS.taxonomy;
}

export type ResolvedPostTermsProps = {
  taxonomy: PostTermsTaxonomy;
  label: string;
  showIcon: boolean;
};

/**
 * Resolve the authored fields against the shared defaults once, so the panel
 * controls and the render read the same fallbacks and default values.
 */
export function resolvePostTermsProps(props: {
  taxonomy?: PostTermsTaxonomy;
  label?: string;
  showIcon?: boolean;
}): ResolvedPostTermsProps {
  return {
    taxonomy: resolvePostTermsTaxonomy(props.taxonomy),
    label: props.label ?? POST_TERMS_DEFAULT_PROPS.label,
    showIcon: props.showIcon ?? POST_TERMS_DEFAULT_PROPS.showIcon,
  };
}
