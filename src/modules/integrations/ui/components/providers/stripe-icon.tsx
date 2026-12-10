import { CreditCardIcon } from "lucide-react";

/** Neutral card mark for the Stripe provider card, not a brand asset. */
export const StripeIcon = ({ className }: { className?: string }) => (
  <CreditCardIcon className={className} aria-label="Stripe" role="img" />
);
