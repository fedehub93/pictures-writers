import type { ComponentConfig } from "@puckeditor/core";

import { richTextFields } from "@/puck/fields/rich-text";
import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { NEWSLETTER_DEFAULT_PROPS } from "./defaults";
import {
  NewsletterButtonLabelField,
  NewsletterButtonVariantField,
  NewsletterEmailPlaceholderField,
  NewsletterErrorMessageField,
  NewsletterFormLocationField,
  NewsletterSuccessMessageField,
} from "./field";
import { renderNewsletterBlock } from "./render";
import type { NewsletterBlockProps } from "./types";

export type { NewsletterBlockProps, NewsletterButtonVariant } from "./types";

/**
 * Newsletter block for post detail templates: reproduces the legacy newsletter
 * box over the existing subscription action, with one inline rich-text copy
 * field, the short form strings, a submit-button variant and the GTM form
 * location. Offered only in the POST_DETAIL template palette (see the template
 * editor config).
 */
export const Newsletter: ComponentConfig<NewsletterBlockProps> = {
  inline: true,
  fields: {
    content: richTextFields.text,
    emailPlaceholder: NewsletterEmailPlaceholderField,
    buttonLabel: NewsletterButtonLabelField,
    successMessage: NewsletterSuccessMessageField,
    errorMessage: NewsletterErrorMessageField,
    buttonVariant: NewsletterButtonVariantField,
    formLocation: NewsletterFormLocationField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: NEWSLETTER_DEFAULT_PROPS,
  render: renderNewsletterBlock,
};
