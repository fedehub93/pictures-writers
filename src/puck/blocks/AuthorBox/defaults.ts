import type { AuthorBoxBlockProps, AuthorBoxLayout } from "./types";

export const AUTHOR_BOX_DEFAULT_LABEL = "";
export const AUTHOR_BOX_DEFAULT_SHOW_AVATAR = true;
export const AUTHOR_BOX_DEFAULT_SHOW_BIO = true;
export const AUTHOR_BOX_DEFAULT_LAYOUT =
  "avatar-left" satisfies AuthorBoxLayout;

export const AUTHOR_BOX_SINGULAR_HEADING = "Autore dell'articolo";
export const AUTHOR_BOX_PLURAL_HEADING = "Autori dell'articolo";

/**
 * The Author box starts with the automatic legacy heading, the avatar and
 * biography visible, and the avatar on the left like the hard-coded widget.
 */
export const AUTHOR_BOX_DEFAULT_PROPS = {
  label: AUTHOR_BOX_DEFAULT_LABEL,
  showAvatar: AUTHOR_BOX_DEFAULT_SHOW_AVATAR,
  showBio: AUTHOR_BOX_DEFAULT_SHOW_BIO,
  avatarLayout: AUTHOR_BOX_DEFAULT_LAYOUT,
} as const satisfies AuthorBoxBlockProps;

/** Resolve any stored layout value to the block's two-value vocabulary. */
export function resolveAuthorBoxLayout(value: unknown): AuthorBoxLayout {
  return value === "avatar-top" ? "avatar-top" : AUTHOR_BOX_DEFAULT_LAYOUT;
}

export type ResolvedAuthorBoxProps = {
  label: string;
  showAvatar: boolean;
  showBio: boolean;
  avatarLayout: AuthorBoxLayout;
};

/**
 * Resolve the authored fields against the shared defaults once, so the panel
 * controls and the render read the same fallbacks and default values.
 */
export function resolveAuthorBoxProps(
  props: Pick<
    AuthorBoxBlockProps,
    "label" | "showAvatar" | "showBio" | "avatarLayout"
  >,
): ResolvedAuthorBoxProps {
  return {
    label: props.label ?? AUTHOR_BOX_DEFAULT_PROPS.label,
    showAvatar:
      props.showAvatar ?? AUTHOR_BOX_DEFAULT_PROPS.showAvatar,
    showBio: props.showBio ?? AUTHOR_BOX_DEFAULT_PROPS.showBio,
    avatarLayout: resolveAuthorBoxLayout(props.avatarLayout),
  };
}

/** The icon-free automatic heading, or the authored override when non-empty. */
export function getAuthorBoxHeading(
  authorCount: number,
  label: string,
): string {
  if (label.trim().length > 0) return label;
  return authorCount > 1
    ? AUTHOR_BOX_PLURAL_HEADING
    : AUTHOR_BOX_SINGULAR_HEADING;
}
