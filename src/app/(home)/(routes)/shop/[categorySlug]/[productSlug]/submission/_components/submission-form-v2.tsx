"use client";

import { FormRunner } from "@/modules/forms/builder/runner/form-runner";
import { FormRootInstance } from "@/modules/forms/builder/types/core";

import { submitProductForm } from "@/actions/submit-product-form";

import { getCaptchaToken } from "@/app/(home)/_components/utils/captcha";
import { useRecaptchaSiteKey } from "@/shared/providers/recaptcha-site-key-provider";

export const SubmissionFormV2 = ({
  rootId,
  formId,
  content,
  gtmEventName,
}: {
  rootId: string;
  formId: string;
  content: FormRootInstance;
  gtmEventName: string | null;
}) => {
  const recaptchaSiteKey = useRecaptchaSiteKey();

  const onSubmit = async (values: Record<string, any>) => {
    const recaptchaToken = await getCaptchaToken(
      recaptchaSiteKey,
      "submit_product_form",
    );

    if (!recaptchaToken) {
      return {
        success: false,
        message: "Security verification failed. Please try again.",
      };
    }

    const data = await submitProductForm(rootId, values, recaptchaToken);

    if (!data.success) {
      return { success: false, message: data.message };
    }

    return { success: true, message: data.message };
  };

  return (
    <FormRunner
      formId={formId}
      onSubmitHandler={onSubmit}
      content={content!}
      gtmEventName={gtmEventName}
    />
  );
};
