import type { NewsletterBlockProps, NewsletterButtonVariant } from "./types";

export const NEWSLETTER_DEFAULT_CONTENT = [
  "<h2>Strumenti settimanali per sceneggiatori</h2>",
  "<p>Entra nella community di sceneggiatori di {{ settings.siteName }}: ogni settimana nella tua inbox trovi strumenti concreti per scrivere meglio.</p>",
  "<ul>",
  "<li>Guide pratiche e analisi dei film che fanno scuola</li>",
  "<li>Scadenze e aggiornamenti sui concorsi di sceneggiatura</li>",
  "<li>Notizie sui laboratori e gli eventi {{ settings.siteName }}</li>",
  "</ul>",
  '<p>* Confermando il modulo accetti la <a href="/privacy/">Privacy Policy</a> di {{ settings.siteName }}.</p>',
].join("");

export const NEWSLETTER_DEFAULT_EMAIL_PLACEHOLDER = "mario.rossi@gmail.com";
export const NEWSLETTER_DEFAULT_BUTTON_LABEL = "Sì, voglio scrivere meglio";
export const NEWSLETTER_DEFAULT_SUCCESS_MESSAGE =
  "Benvenuto a bordo! Controlla la tua inbox per confermare l'iscrizione. Ci vediamo nella prossima email.";
export const NEWSLETTER_DEFAULT_ERROR_MESSAGE =
  "oppure contattaci scrivendo a {{ settings.contactEmail }}.";
export const NEWSLETTER_DEFAULT_BUTTON_VARIANT =
  "default" satisfies NewsletterButtonVariant;
export const NEWSLETTER_DEFAULT_FORM_LOCATION = "blog_post_bottom";

/**
 * The Newsletter starts with the legacy editorial copy (with the settings
 * tokens for the Installation-dependent parts), the legacy form strings, the
 * primary button look and the legacy analytics location.
 */
export const NEWSLETTER_DEFAULT_PROPS = {
  content: NEWSLETTER_DEFAULT_CONTENT,
  emailPlaceholder: NEWSLETTER_DEFAULT_EMAIL_PLACEHOLDER,
  buttonLabel: NEWSLETTER_DEFAULT_BUTTON_LABEL,
  successMessage: NEWSLETTER_DEFAULT_SUCCESS_MESSAGE,
  errorMessage: NEWSLETTER_DEFAULT_ERROR_MESSAGE,
  buttonVariant: NEWSLETTER_DEFAULT_BUTTON_VARIANT,
  formLocation: NEWSLETTER_DEFAULT_FORM_LOCATION,
} as const satisfies NewsletterBlockProps;

export const NEWSLETTER_BUTTON_VARIANT_OPTIONS: readonly {
  value: NewsletterButtonVariant;
  label: string;
}[] = [
  { value: "default", label: "Default" },
  { value: "secondary", label: "Secondary" },
  { value: "outline", label: "Outline" },
  { value: "ghost", label: "Ghost" },
];

/** Resolve any stored variant to the four-value vocabulary, defaulting safely. */
export function resolveNewsletterButtonVariant(
  value: unknown,
): NewsletterButtonVariant {
  return NEWSLETTER_BUTTON_VARIANT_OPTIONS.some(
    (option) => option.value === value,
  )
    ? (value as NewsletterButtonVariant)
    : NEWSLETTER_DEFAULT_BUTTON_VARIANT;
}

export type ResolvedNewsletterProps = {
  emailPlaceholder: string;
  buttonLabel: string;
  successMessage: string;
  errorMessage: string;
  buttonVariant: NewsletterButtonVariant;
  formLocation: string;
};

/**
 * Resolve the authored fields against the shared defaults once, so the panel
 * controls and the render read the same fallbacks and default values.
 */
export function resolveNewsletterProps(
  props: Pick<
    NewsletterBlockProps,
    | "emailPlaceholder"
    | "buttonLabel"
    | "successMessage"
    | "errorMessage"
    | "buttonVariant"
    | "formLocation"
  >,
): ResolvedNewsletterProps {
  return {
    emailPlaceholder:
      props.emailPlaceholder ??
      NEWSLETTER_DEFAULT_PROPS.emailPlaceholder,
    buttonLabel: props.buttonLabel ?? NEWSLETTER_DEFAULT_PROPS.buttonLabel,
    successMessage:
      props.successMessage ?? NEWSLETTER_DEFAULT_PROPS.successMessage,
    errorMessage: props.errorMessage ?? NEWSLETTER_DEFAULT_PROPS.errorMessage,
    buttonVariant: resolveNewsletterButtonVariant(props.buttonVariant),
    formLocation:
      props.formLocation ?? NEWSLETTER_DEFAULT_PROPS.formLocation,
  };
}
