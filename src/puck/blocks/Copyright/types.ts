import type { LinkListItem } from "@/puck/fields/link";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { LayoutValue } from "@/puck/fields/layout";
import type { TypographyProps } from "@/puck/fields/typography";
import type { SiteRegionMetadata } from "@/puck/metadata";
import type { BlockDragRef } from "@/puck/types";
import type { Responsive } from "@/puck/utils/responsive";
import type { PuckStyles } from "@/puck/utils/style-tree";

/** Authored content of the Copyright block, grouped in one editor section. */
export type CopyrightBlockContent = {
  /** Include the current year in the copyright line. */
  showYear?: boolean;
  /** Optional text appended after the copyright line. */
  extraText?: string;
  /** Optional links appended after the copyright line. */
  links?: LinkListItem[];
};

export type CopyrightBlockProps = {
  content?: CopyrightBlockContent;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  styles?: PuckStyles;
};

/** Inputs accepted by the pure render, before style variables are computed. */
export type CopyrightBlockRenderProps = CopyrightBlockProps & {
  /** Site name read from Installation settings by the server renderer. */
  siteName?: string;
  /** Current year, injectable for deterministic rendering. */
  year?: number;
  /** Installation metadata supplied by the Site region editor canvas. */
  metadata?: SiteRegionMetadata;
  /**
   * Editor-only: keep hidden blocks selectable and cancel link navigation, so
   * the canvas keeps the click.
   */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
};

export type CopyrightBlockUiProps = {
  content?: CopyrightBlockContent;
  /** Site name resolved by the renderer: server props or metadata. */
  siteName?: string;
  /** Current year, injectable for deterministic rendering. */
  year?: number;
  /** Responsive style variables produced by the shared style utilities. */
  styleVars?: Record<string, string>;
  /** Editor visibility classes, empty on the public render. */
  layoutClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: cancel link navigation so the canvas keeps the click. */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
};
