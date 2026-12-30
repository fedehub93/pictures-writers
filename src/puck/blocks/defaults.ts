import type { ButtonProps } from "./Button/types";
import type { ContainerBlockProps } from "./Container/types";
import type { HeadingProps } from "./Heading/types";
import type { SeparatorBlockProps } from "./Separator/types";
import type { TextBlockProps } from "./Text/types";
import type { FormBlockProps } from "./Form/types";
import type { BrandBlockProps } from "./Brand/types";
import type { CopyrightBlockProps } from "./Copyright/types";
import type { LinkListBlockProps } from "./LinkList/types";
import type { NavbarBlockProps } from "./NavbarBlock/types";
import type { SearchBarBlockProps } from "./SearchBar/types";
import type { TopBarBlockProps } from "./TopBar/types";
import type { LatestPostsBlockProps } from "./LatestPosts/types";
import type { ProductsBlockProps } from "./Products/types";
import type { ReviewsBlockProps } from "./Reviews/types";

import {
  BRAND_DEFAULT_CONTENT,
  BRAND_DEFAULT_TYPOGRAPHY,
} from "./Brand/defaults";
import { BUTTON_DEFAULT_VARIANT } from "./Button/constants";
import { ACTION_BUTTON_DEFAULT_PROPS } from "./ActionButton/defaults";
import { AUTHOR_BOX_DEFAULT_PROPS } from "./AuthorBox/defaults";
import { POST_TERMS_DEFAULT_PROPS } from "./PostTerms/defaults";
import { NEWSLETTER_DEFAULT_PROPS } from "./Newsletter/defaults";
import { CONTAINER_DEFAULT_LAYOUT } from "./Container/defaults";
import {
  COPYRIGHT_DEFAULT_CONTENT,
  COPYRIGHT_DEFAULT_TYPOGRAPHY,
} from "./Copyright/defaults";
import { HEADING_DEFAULT_LEVEL } from "./Heading/level";
import { LINK_LIST_DEFAULT_CONTENT } from "./LinkList/defaults";
import { LATEST_POSTS_DEFAULT_CONTENT } from "./LatestPosts/defaults";
import { PRODUCTS_DEFAULT_CONTENT } from "./Products/defaults";
import { REVIEWS_DEFAULT_CONTENT } from "./Reviews/defaults";
import { NAVBAR_BLOCK_DEFAULT_CONTENT } from "./NavbarBlock/defaults";
import { SEARCH_BAR_DEFAULT_CONTENT } from "./SearchBar/defaults";
import { SEPARATOR_DEFAULT_SIZE } from "./Separator/defaults";
import {
  TOP_BAR_DEFAULT_DECORATION,
  TOP_BAR_DEFAULT_LAYOUT,
  TOP_BAR_DEFAULT_SIZE,
  TOP_BAR_DEFAULT_SPACING,
} from "./TopBar/defaults";

/**
 * The default props of every Puck block, defined once.
 *
 * Each editor component config assigns its constant from here as
 * `defaultProps`, and the public render config applies the same constant
 * through `withPublicDefaults`. Keeping the definitions in one module is what
 * keeps the two paths from drifting: a block either has no defaults or has
 * exactly one definition of them.
 *
 * The composite objects (Top bar, Brand, and the rest of the region blocks)
 * live here too, so their `index.tsx` does not have to restate what is already
 * a constant in the block's own `defaults` module.
 *
 * A block's starting look stays in `defaultProps`, with two exceptions. The
 * Button's base box and its Variant live in `puck-button-box` and the variant
 * classes in `puck-base.css`, because a padding written as a default prop is
 * indistinguishable from an authored value and clearing the field would
 * collapse the Button (ADR-0045). The Separator's line colour starts as a
 * class variable (`puck-separator-line`) so an authored colour has no inline
 * default to override; its box default stays here. The Top bar keeps every
 * default it has here.
 */

export const CONTAINER_DEFAULT_PROPS: ContainerBlockProps = {
  items: [],
  styles: {
    base: {
      layout: CONTAINER_DEFAULT_LAYOUT,
    },
  },
};

export const HEADING_DEFAULT_PROPS: HeadingProps = {
  text: "<p>Heading</p>",
  level: HEADING_DEFAULT_LEVEL,
};

/**
 * The Button has no Spacing default: the target-sized box is the block's base
 * box, declared by `puck-button-box` in `puck-base.css`. As a default prop it
 * would read as an authored value, so clearing the field would collapse the
 * Button instead of returning the box (ADR-0045).
 */
export const BUTTON_DEFAULT_PROPS: ButtonProps = {
  button: {
    variant: BUTTON_DEFAULT_VARIANT,
    link: {
      type: "external",
      url: "",
      label: "Inserisci il tuo link",
    },
  },
};

export const SEPARATOR_DEFAULT_PROPS: SeparatorBlockProps = {
  styles: {
    base: {
      size: SEPARATOR_DEFAULT_SIZE,
    },
  },
};

export const TEXT_DEFAULT_PROPS: TextBlockProps = {
  text: "<p>Add your text here.</p>",
};

export const FORM_DEFAULT_PROPS: FormBlockProps = {
  form: {
    id: "",
    content: null,
    gtmEventName: "",
  },
};

export const TOP_BAR_DEFAULT_PROPS: TopBarBlockProps = {
  content: [],
  settings: { dismissible: false },
  styles: {
    base: {
      layout: TOP_BAR_DEFAULT_LAYOUT,
      size: TOP_BAR_DEFAULT_SIZE,
      spacing: TOP_BAR_DEFAULT_SPACING,
      decoration: TOP_BAR_DEFAULT_DECORATION,
    },
  },
};

export const SEARCH_BAR_DEFAULT_PROPS: SearchBarBlockProps = {
  content: SEARCH_BAR_DEFAULT_CONTENT,
};

export const LINK_LIST_DEFAULT_PROPS: LinkListBlockProps = {
  content: LINK_LIST_DEFAULT_CONTENT,
};

export const BRAND_DEFAULT_PROPS: BrandBlockProps = {
  content: BRAND_DEFAULT_CONTENT,
  styles: {
    base: {
      typography: BRAND_DEFAULT_TYPOGRAPHY,
    },
  },
};

export const COPYRIGHT_DEFAULT_PROPS: CopyrightBlockProps = {
  content: COPYRIGHT_DEFAULT_CONTENT,
  styles: {
    base: {
      typography: COPYRIGHT_DEFAULT_TYPOGRAPHY,
    },
  },
};

export const NAVBAR_BLOCK_DEFAULT_PROPS: NavbarBlockProps = {
  content: NAVBAR_BLOCK_DEFAULT_CONTENT,
};

export const LATEST_POSTS_DEFAULT_PROPS: LatestPostsBlockProps = {
  content: LATEST_POSTS_DEFAULT_CONTENT,
};

export const REVIEWS_DEFAULT_PROPS: ReviewsBlockProps = {
  content: REVIEWS_DEFAULT_CONTENT,
};

export const PRODUCTS_DEFAULT_PROPS: ProductsBlockProps = {
  content: PRODUCTS_DEFAULT_CONTENT,
};

/**
 * Every block that has defaults, keyed by component name.
 *
 * The map is the registry the parity test walks: a block listed here must
 * expose the same object as its `defaultProps` in the editor config and receive
 * it from the public render. Icon and Image deliberately have no entry because
 * they need no default.
 */
export const BLOCK_DEFAULT_PROPS: Record<string, object> = {
  Container: CONTAINER_DEFAULT_PROPS,
  Heading: HEADING_DEFAULT_PROPS,
  Button: BUTTON_DEFAULT_PROPS,
  ActionButton: ACTION_BUTTON_DEFAULT_PROPS,
  AuthorBox: AUTHOR_BOX_DEFAULT_PROPS,
  PostTerms: POST_TERMS_DEFAULT_PROPS,
  Newsletter: NEWSLETTER_DEFAULT_PROPS,
  Separator: SEPARATOR_DEFAULT_PROPS,
  Text: TEXT_DEFAULT_PROPS,
  Form: FORM_DEFAULT_PROPS,
  TopBar: TOP_BAR_DEFAULT_PROPS,
  SearchBar: SEARCH_BAR_DEFAULT_PROPS,
  LinkList: LINK_LIST_DEFAULT_PROPS,
  Brand: BRAND_DEFAULT_PROPS,
  Copyright: COPYRIGHT_DEFAULT_PROPS,
  NavbarBlock: NAVBAR_BLOCK_DEFAULT_PROPS,
  LatestPosts: LATEST_POSTS_DEFAULT_PROPS,
  Products: PRODUCTS_DEFAULT_PROPS,
  Reviews: REVIEWS_DEFAULT_PROPS,
};
