import type { ReactNode } from "react";

import type { NewsletterButtonVariant } from "@/shared/components/newsletter-form";
import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type { NewsletterButtonVariant };

/**
 * The Newsletter block's authored content: one inline rich-text copy field
 * (the Text descriptor), the short form strings, the submit-button variant
 * and the GTM form location.
 */
export type NewsletterBlockProps = {
  /**
   * Authored rich text HTML for the box copy, including the privacy note and
   * its inline link. Shares the Text descriptor with the public render config.
   */
  content?: ReactNode;
  emailPlaceholder?: string;
  buttonLabel?: string;
  successMessage?: string;
  errorMessage?: string;
  buttonVariant?: NewsletterButtonVariant;
  formLocation?: string;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
