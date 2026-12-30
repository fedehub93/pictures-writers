"use client";

import "client-only";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";

import { Icon } from "@/shared/ui/icon-picker";
import { cn } from "@/shared/lib/utils";

import { InlineSmartLink } from "@/puck/fields/link/ui/inline-link";
import { resolveIconStrokeWidth } from "@/puck/fields/icon/constants";
import {
  BUTTON_BASE_BOX_CLASS,
  BUTTON_ICON_DEFAULT_POSITION,
  BUTTON_ICON_DEFAULT_SPACING,
} from "@/puck/blocks/Button/constants";
import { getButtonVariantClass } from "@/puck/blocks/Button/variants";

import { FreeDigitalDownloadModal } from "@/app/(home)/_components/modals/free-digital-download-modal";
import {
  PRODUCT_CHECKOUT_ERROR_MESSAGE,
  submitProductCheckout,
} from "@/modules/shop/products/lib/product-checkout";

import type { ActionButtonViewProps } from "../types";

/**
 * Client interaction surface of the Action button. The public page and the
 * canvas render the same markup from the resolved catalog entry and product
 * context; the canvas only disables the action's side effects so a click
 * selects the block.
 */
export const ActionButtonView = ({
  behavior,
  actionKey,
  product,
  button,
  label,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  editing = false,
  dragRef,
}: ActionButtonViewProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const iconName = button?.icon?.name;
  const iconStrokeWidth = resolveIconStrokeWidth(button?.icon?.strokeWidth);
  const hasIcon = Boolean(iconName);
  const iconPosition = button?.iconPosition ?? BUTTON_ICON_DEFAULT_POSITION;
  const iconSpacing = button?.iconSpacing ?? BUTTON_ICON_DEFAULT_SPACING;

  const icon = hasIcon ? (
    <Icon
      name={iconName!}
      strokeWidth={iconStrokeWidth}
      aria-hidden="true"
      focusable="false"
      className="size-[1em] shrink-0"
    />
  ) : null;

  const content =
    hasIcon && label ? (
      <>
        {iconPosition === "before" ? icon : null}
        {label}
        {iconPosition === "after" ? icon : null}
      </>
    ) : (
      label
    );

  const rootClassName = cn(
    "puck-dim puck-typo puck-deco",
    "puck-button",
    getButtonVariantClass(button?.variant),
    BUTTON_BASE_BOX_CLASS,
    hasIcon ? "inline-flex items-center" : "inline-block",
    "puck-block-root",
    layoutClassName,
    animationClassName,
  );
  const rootStyle = hasIcon
    ? { ...styleVars, gap: iconSpacing }
    : styleVars;

  if (behavior === "submission") {
    const submissionHref = `${product.url}submission`;
    return (
      <InlineSmartLink
        link={{ type: "external", url: submissionHref }}
        id={cssId}
        editing={editing}
        dragRef={dragRef}
        className={rootClassName}
        style={rootStyle}
      >
        {content}
      </InlineSmartLink>
    );
  }

  if (behavior === "download") {
    return (
      <>
        <button
          type="button"
          data-action={actionKey}
          id={cssId}
          ref={dragRef}
          className={rootClassName}
          style={rootStyle}
          onClick={
            editing
              ? undefined
              : () => {
                  setIsOpen(true);
                }
          }
        >
          {content}
        </button>
        {!editing && isOpen && product.form ? (
          <FreeDigitalDownloadModal
            rootId={product.id}
            formId={product.form.id}
            content={product.form.content}
            gtmEventName={product.form.gtmEventName}
            productSlug={product.slug}
            title={product.title}
            imageCoverUrl={product.cover?.url ?? ""}
            isOpen={isOpen}
            setIsOpen={setIsOpen}
            siteName={product.siteName}
          />
        ) : null}
      </>
    );
  }

  const onCheckout = async () => {
    if (editing) return;
    setIsLoading(true);
    try {
      const ok = await submitProductCheckout(product.id);
      if (!ok) toast.error(PRODUCT_CHECKOUT_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      data-action={actionKey}
      id={cssId}
      ref={dragRef}
      className={rootClassName}
      style={rootStyle}
      disabled={isLoading}
      onClick={editing ? undefined : onCheckout}
    >
      {content}
      {isLoading ? (
        <Loader2 className="size-[1em] shrink-0 animate-spin" aria-hidden="true" />
      ) : null}
    </button>
  );
};
