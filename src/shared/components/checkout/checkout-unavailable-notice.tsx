export const CHECKOUT_UNAVAILABLE_MESSAGE =
  "L'acquisto online non è al momento disponibile. Riprova più tardi.";

/**
 * Neutral explanation shown in place of the buy action when the shop cannot
 * take an online payment. It is plain markup so both a server component (the
 * webinar summary) and a client component (the mobile bottom bar) can render
 * it without carrying a provider key to the browser.
 */
export const CheckoutUnavailableNotice = ({
  className,
}: {
  className?: string;
}) => (
  <p className={className ?? "text-sm text-muted-foreground"}>
    {CHECKOUT_UNAVAILABLE_MESSAGE}
  </p>
);
