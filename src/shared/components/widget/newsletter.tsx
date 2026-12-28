"use client";

import type { z } from "zod/mini";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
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

interface WidgetNewsletter {
  label: string;
  contactEmail: string | null;
  /** The Installation's name, so the copy names the site's own community. */
  siteName: string | null;
}

const WidgetNewsletter = ({
  label,
  contactEmail,
  siteName,
}: WidgetNewsletter) => {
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
    try {
      setError("");
      setSuccess("");

      startTransition(async () => {
        // Execute reCAPTCHA first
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
              form_location: "blog_post_bottom",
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
        "Qualcosa è andato storto. Prego riprovare o contattare il supporto."
      );
      setSuccess("");
    }
  };

  return (
    <div id="newsletter_form" className="snippet newsletter relative">
      <h6 className="snippet__title">{label}</h6>
      {success && (
        <div className="newsletter__success">
          <p>
            Benvenuto a bordo! Controlla la tua inbox per confermare
            l&apos;iscrizione. Ci vediamo nella prossima email.
          </p>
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
            oppure contattaci scrivendo a{" "}
            {contactEmail ? <strong>{contactEmail}</strong> : "il supporto"}.
          </p>
        </div>
      )}
      {!success && !error && (
        <>
          <div className="newsletter__box">
            {siteName
              ? `Entra nella community di sceneggiatori di ${siteName}: ogni settimana nella tua inbox trovi strumenti concreti per scrivere meglio.`
              : "Entra nella community: ogni settimana nella tua inbox trovi strumenti concreti per scrivere meglio."}
            <br />
            <br />
            <ul className="list-disc pl-4">
              <li>Guide pratiche e analisi dei film che fanno scuola</li>
              <li>Scadenze e aggiornamenti sui concorsi di sceneggiatura</li>
              <li>
                {siteName
                  ? `Notizie sui laboratori e gli eventi ${siteName}`
                  : "Notizie sui laboratori e gli eventi"}
              </li>
            </ul>
          </div>
          <div className="text-sm text-muted-foreground">
            * Confermando il modulo accetti la&nbsp;
            <Link
              className="text-primary"
              href="https://www.iubenda.com/privacy-policy/49078580"
            >
              Privacy Policy
            </Link>{" "}
            {siteName ? `di ${siteName}.` : "del sito."}
          </div>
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
                  placeholder="mario.rossi@gmail.com"
                  disabled={isSubmitting}
                  containerProps={{ className: "flex-1" }}
                />
                <Button
                  type="submit"
                  className="lg:self-end"
                  disabled={!isValid || isSubmitting || isRecaptchaLoading}
                >
                  Sì, voglio scrivere meglio
                </Button>
              </form>
            </Form>
          )}
        </>
      )}
    </div>
  );
};

export default WidgetNewsletter;
