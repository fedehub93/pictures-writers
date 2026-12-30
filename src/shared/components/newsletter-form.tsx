"use client";

import "client-only";

import type { ComponentProps, ReactNode } from "react";
import type { z } from "zod/mini";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BeatLoader } from "react-spinners";
import { sendGTMEvent } from "@next/third-parties/google";
import toast from "react-hot-toast";

import { Form } from "@/shared/ui/form";
import { Button } from "@/shared/ui/button";

import { SubscribeSchema } from "@/schemas";

import { subscribe } from "@/actions/subscribe";

import { GoogleRecaptchaV3 } from "@/shared/components/google-recaptchav3";
import { useRecaptchaSiteKey } from "@/shared/providers/recaptcha-site-key-provider";

import { GenericInput } from "@/shared/components/form-component/generic-input";

import { getCaptchaToken } from "@/app/(home)/_components/utils/captcha";

export type NewsletterButtonVariant = Extract<
  NonNullable<ComponentProps<typeof Button>["variant"]>,
  "default" | "secondary" | "outline" | "ghost"
>;

export interface NewsletterFormProps {
  /** Main copy shown above the form: authored rich text for the block, legacy markup for the widget. */
  copy: ReactNode;
  emailPlaceholder: string;
  buttonLabel: string;
  successMessage: string;
  /** Tail of the error panel after the inline retry control. */
  errorMessage: ReactNode;
  buttonVariant?: NewsletterButtonVariant;
  /** Sent as `form_location` in the success-only GTM event. */
  formLocation: string;
  /** Canvas preview: submit never reaches reCAPTCHA or the subscription action. */
  editing?: boolean;
}

export const NewsletterForm = ({
  copy,
  emailPlaceholder,
  buttonLabel,
  successMessage,
  errorMessage,
  buttonVariant = "default",
  formLocation,
  editing = false,
}: NewsletterFormProps) => {
  const recaptchaSiteKey = useRecaptchaSiteKey();
  const [error, setError] = useState<string | undefined>("");
  const [success, setSuccess] = useState<string | undefined>("");
  const [isPending, startTransition] = useTransition();
  const [isRecaptchaLoading, setIsRecaptchaLoading] = useState(false);

  const form = useForm<z.input<typeof SubscribeSchema>>({
    resolver: zodResolver(SubscribeSchema),
    defaultValues: {
      email: "",
    },
  });

  const { isSubmitting, isValid } = form.formState;

  const onSubmit = async (values: z.input<typeof SubscribeSchema>) => {
    if (editing) return;

    try {
      setError("");
      setSuccess("");

      startTransition(async () => {
        setIsRecaptchaLoading(true);
        const recaptchaToken = await getCaptchaToken(
          recaptchaSiteKey,
          "subscribe_newsletter",
        );
        setIsRecaptchaLoading(false);

        if (!recaptchaToken) {
          toast.error("Security verification failed. Please try again.");
          return;
        }

        subscribe(values, recaptchaToken).then((data) => {
          if (!data.success) {
            setError(data.message);
            setSuccess("");
          }

          if (data.success && typeof window !== "undefined") {
            setError("");
            setSuccess(data.message);
            sendGTMEvent({
              event: "newsletter_signup",
              form_type: "newsletter",
              form_location: formLocation,
              page_path: window.location.pathname,
              page_title: document.title,
              email_domain: values.email.split("@")[1],
            });
          }
        });
      });
    } catch (_error) {
      setIsRecaptchaLoading(false);
      setError(
        "Qualcosa è andato storto. Prego riprovare o contattare il supporto.",
      );
      setSuccess("");
    }
  };

  return (
    <>
      {success && (
        <div className="newsletter__success">
          <p>{successMessage}</p>
          <p className="text-sm text-muted-foreground">
            Potrai annullare la sottoscrizione in qualsiasi momento, direttamente
            dalle email che riceverai.
          </p>
        </div>
      )}
      {error && (
        <div className="newsletter__error">
          <p>Ooops, qualcosa è andato storto...</p>
          <p>
            Per favore,{" "}
            <button type="button" onClick={() => setError("")}>
              <u>riprova</u>
            </button>{" "}
            {errorMessage}
          </p>
        </div>
      )}
      {!success && !error && (
        <>
          {copy}
          <GoogleRecaptchaV3 />
          {isPending || isRecaptchaLoading ? (
            <>
              <BeatLoader />
              {isRecaptchaLoading ? "Verifica..." : "Invio..."}
            </>
          ) : (
            <Form {...form}>
              <form
                className="flex flex-col lg:flex-row lg:items-center gap-2 w-full"
                onSubmit={form.handleSubmit(onSubmit)}
              >
                <GenericInput
                  control={form.control}
                  name="email"
                  label="Email"
                  placeholder={emailPlaceholder}
                  disabled={isSubmitting}
                  containerProps={{ className: "flex-1" }}
                />
                <Button
                  type="submit"
                  variant={buttonVariant}
                  className="lg:self-end"
                  disabled={!isValid || isSubmitting || isRecaptchaLoading}
                >
                  {buttonLabel}
                </Button>
              </form>
            </Form>
          )}
        </>
      )}
    </>
  );
};
