"use client";

import type { HydratedFormProps } from "@/puck/fields/form";
import type { BlockDragRef } from "@/puck/types";
import { FormRunner } from "@/modules/forms/builder/runner/form-runner";
import { submitForm } from "@/actions/submit-form";
import { cn } from "@/shared/lib/utils";

import { getCaptchaToken } from "@/app/(home)/_components/utils/captcha";
import { useRecaptchaSiteKey } from "@/shared/providers/recaptcha-site-key-provider";

export const FormBlockUi = ({
  form,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  dragRef,
}: {
  form?: HydratedFormProps;
  styleVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
}) => {
  const recaptchaSiteKey = useRecaptchaSiteKey();

  if (!form || !form.content)
    return (
      // The placeholder is the block root in this state too: without the ref an
      // empty Form could not be selected in the canvas. It deliberately keeps
      // its own `size-full` box instead of `puck-dim`: the message fills the
      // area it is dropped in, and the authored size and spacing only describe
      // the real form.
      <div
        id={cssId}
        ref={dragRef}
        className={cn(
          "flex items-center justify-center size-full puck-block-root",
          layoutClassName,
          animationClassName,
        )}
        style={styleVars}
      >
        Select a valid form!
      </div>
    );

  const onSubmit = async (values: Record<string, any>) => {
    const recaptchaToken = await getCaptchaToken(
      recaptchaSiteKey,
      "submit_form",
    );

    if (!recaptchaToken) {
      return {
        success: false,
        message: "Security verification failed. Please try again.",
      };
    }

    const data = await submitForm(form.id, values, recaptchaToken);

    if (!data.success) {
      return { success: false, message: data.message };
    }

    return { success: true, message: data.message };
  };

  return (
    <div
      id={cssId}
      ref={dragRef}
      className={cn("puck-dim puck-block-root", layoutClassName, animationClassName)}
      style={styleVars}
    >
      <FormRunner
        formId={form.id}
        onSubmitHandler={onSubmit}
        gtmEventName={form.gtmEventName}
        content={form.content}
      />
    </div>
  );
};
