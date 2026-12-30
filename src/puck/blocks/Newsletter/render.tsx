import type { PuckComponent } from "@puckeditor/core";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getPublicRichTextHtml } from "@/puck/lib/public-rich-text";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";
import { NewsletterForm } from "@/shared/components/newsletter-form";
import { cn } from "@/shared/lib/utils";

import { resolveNewsletterProps } from "./defaults";
import type { NewsletterBlockProps } from "./types";

/**
 * Pure render shared by the template canvas and the public page.
 *
 * The block reproduces the legacy newsletter box and delegates the whole
 * client submission flow to the shared NewsletterForm: double opt-in,
 * confirmation email, `form.submitted` against the internal newsletter Form
 * identity, success-only GTM event, no FormSubmission. While editing the form
 * is inert. The main copy is one inline rich-text field publishing clean
 * root-owned HTML through the public transform, exactly like Text.
 */
export const renderNewsletterBlock: PuckComponent<NewsletterBlockProps> = ({
  content,
  emailPlaceholder,
  buttonLabel,
  successMessage,
  errorMessage,
  buttonVariant,
  formLocation,
  styles,
  animation,
  puck,
}) => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const decorationVars = {
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
  };
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
    ...decorationVars,
  };
  const editing = puck?.isEditing ?? false;
  const layoutClassName = getLayoutClassNames(layout, { editing });
  const animationClassName = getAnimationClassName(animation);
  const cssId = getLayoutCssId(layout);
  const resolved = resolveNewsletterProps({
    emailPlaceholder,
    buttonLabel,
    successMessage,
    errorMessage,
    buttonVariant,
    formLocation,
  });
  const publicHtml = getPublicRichTextHtml(content);
  const copy = publicHtml !== undefined ? (
    <div
      className="newsletter__box puck-newsletter-copy puck-rich-text"
      dangerouslySetInnerHTML={{ __html: publicHtml }}
    />
  ) : (
    <div className="newsletter__box puck-newsletter-copy puck-rich-text">
      {content}
    </div>
  );

  return (
    <div
      id={cssId}
      ref={puck?.dragRef}
      className={cn(
        "block puck-dim puck-typo puck-block-root puck-deco puck-newsletter-box newsletter relative puck-newsletter",
        layoutClassName,
        animationClassName,
      )}
      style={styleVars}
    >
      <div className="flex flex-col gap-6">
        <NewsletterForm
          copy={copy}
          emailPlaceholder={resolved.emailPlaceholder}
          buttonLabel={resolved.buttonLabel}
          successMessage={resolved.successMessage}
          errorMessage={resolved.errorMessage}
          buttonVariant={resolved.buttonVariant}
          formLocation={resolved.formLocation}
          editing={editing}
        />
      </div>
    </div>
  );
};
