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
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";
import { readTemplateProductContext } from "@/puck/template/metadata";

import {
  DEFAULT_PRODUCT_ACTION_KEY,
  getProductActionEntry,
  resolveProductAction,
} from "@/modules/shop/products/lib/product-actions";
import { CheckoutUnavailableNotice } from "@/shared/components/checkout/checkout-unavailable-notice";
import { cn } from "@/shared/lib/utils";

import { BUTTON_BASE_WIDTH } from "@/puck/blocks/Button/constants";

import type { ActionButtonProps } from "./types";
import { ActionButtonView } from "./ui/action-button";

/**
 * Pure render shared by the template canvas and the public page.
 *
 * The product context arrives in Puck metadata from the server template render
 * or the builder sample snapshot. An action the current product cannot run
 * renders no button publicly; the canvas keeps a selectable marker explaining
 * why. A paid product whose Stripe Integration is unavailable keeps the legacy
 * checkout-unavailable notice; the action button's visual fields reuse the
 * Button's base box, variants, styles and animation.
 */
export const renderActionButtonBlock: PuckComponent<ActionButtonProps> = ({
  action,
  button,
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
    ...getSizeVars(size, { baseWidth: BUTTON_BASE_WIDTH }),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
    ...decorationVars,
  };
  const layoutClassName = getLayoutClassNames(layout, {
    editing: puck?.isEditing,
  });
  const animationClassName = getAnimationClassName(animation);
  const cssId = getLayoutCssId(layout);
  const editing = puck?.isEditing ?? false;
  const product = readTemplateProductContext(puck?.metadata);
  const actionKey = action ?? DEFAULT_PRODUCT_ACTION_KEY;
  const entry = getProductActionEntry(actionKey);
  const resolution = resolveProductAction(actionKey, product);

  if (resolution.status === "inapplicable") {
    if (!editing) return <></>;

    return (
      <div
        id={cssId}
        ref={puck?.dragRef}
        className={cn(
          "block puck-dim puck-typo puck-block-root",
          Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
          layoutClassName,
          animationClassName,
        )}
        style={styleVars}
      >
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          Action button — {resolution.reason}
        </p>
      </div>
    );
  }

  if (resolution.status === "unavailable") {
    return (
      <div
        id={cssId}
        ref={puck?.dragRef}
        className={cn(
          "block puck-dim puck-typo puck-block-root",
          Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
          layoutClassName,
          animationClassName,
        )}
        style={styleVars}
      >
        <CheckoutUnavailableNotice />
      </div>
    );
  }

  if (!product || !entry) return <></>;

  const label = button?.label?.trim()
    ? button.label
    : entry.defaultLabel;

  return (
    <ActionButtonView
      behavior={entry.behavior}
      actionKey={entry.key}
      product={product}
      button={button}
      label={label}
      styleVars={styleVars}
      layoutClassName={layoutClassName}
      animationClassName={animationClassName}
      cssId={cssId}
      editing={editing}
      dragRef={puck?.dragRef}
    />
  );
};
