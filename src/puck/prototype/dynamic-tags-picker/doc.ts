/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * The mock "puckData" of the canvas blocks. Text fields store the raw string
 * with `{{ }}` tokens (ADR-0058); whole-value fields (image, link target) store
 * the Smart-link-style discriminated union: authored content OR exactly one
 * dynamic source. The same doc is edited through all three variants, so the
 * storage format shows itself as UI-independent.
 */

export interface StaticImageValue {
  kind: "static";
  src?: string;
}

export interface DynamicImageValue {
  kind: "dynamic";
  source: string;
}

export type ImageValue = StaticImageValue | DynamicImageValue;

export interface StaticLinkValue {
  kind: "static";
  /** The Smart-link type; `page` picks from MOCK_PAGES, `external` is a URL. */
  smartType: "external" | "page";
  url?: string;
  pageId?: string;
}

export interface DynamicLinkValue {
  kind: "dynamic";
  source: string;
}

export type LinkValue = StaticLinkValue | DynamicLinkValue;

export interface ProtoDoc {
  /** The Heading block's content, raw text with tokens (canvas Tiptap stand-in). */
  heading: string;
  /** The Image block's src (whole-value) and alt (composable text). */
  image: ImageValue;
  imageAlt: string;
  /** The Button block's label (composable text) and link target (whole-value). */
  buttonLabel: string;
  buttonLink: LinkValue;
}

export const DEFAULT_DOC: ProtoDoc = {
  heading: "Read {{ post.title }} by {{ post.author }}",
  image: { kind: "dynamic", source: "post.cover" },
  imageAlt: "Cover of the book",
  buttonLabel: "More by {{ post.author }} on {{ settings.siteName }}",
  buttonLink: { kind: "dynamic", source: "post.url" },
};
