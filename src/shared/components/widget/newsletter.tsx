import Link from "next/link";

import { NewsletterForm } from "@/shared/components/newsletter-form";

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
  return (
    <div id="newsletter_form" className="snippet newsletter relative">
      <h6 className="snippet__title">{label}</h6>
      <NewsletterForm
        copy={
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
          </>
        }
        emailPlaceholder="mario.rossi@gmail.com"
        buttonLabel="Sì, voglio scrivere meglio"
        successMessage="Benvenuto a bordo! Controlla la tua inbox per confermare l'iscrizione. Ci vediamo nella prossima email."
        errorMessage={
          <>
            oppure contattaci scrivendo a{" "}
            {contactEmail ? <strong>{contactEmail}</strong> : "il supporto"}.
          </>
        }
        buttonVariant="default"
        formLocation="blog_post_bottom"
      />
    </div>
  );
};

export default WidgetNewsletter;
