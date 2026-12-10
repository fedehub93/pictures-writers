import { INTEGRATION_PROVIDER_STRIPE } from "../constants";
import { StripeIntegrationForm } from "../../ui/components/providers/stripe-form";
import { StripeIcon } from "../../ui/components/providers/stripe-icon";
import { stripeConfigSchema } from "./stripe-config";
import {
  stripeKeyModesMatch,
  stripeSecretFields,
  stripeSecretsSchema,
} from "./stripe-secrets";
import type { IntegrationProviderDescriptor } from "./types";

export const stripeIntegrationDescriptor: IntegrationProviderDescriptor = {
  provider: INTEGRATION_PROVIDER_STRIPE,
  presentation: {
    name: "Stripe",
    description:
      "Hosted checkout for paid products. Card data is collected by Stripe, never by this site.",
    Icon: StripeIcon,
  },
  configSchema: stripeConfigSchema,
  secretsSchema: stripeSecretsSchema,
  secretFields: stripeSecretFields,
  affectsPublicSite: true,
  isReady: ({ config, secretKeys, secretValues }) => {
    const parsed = stripeConfigSchema.safeParse(config);
    if (!parsed.success) {
      return false;
    }

    const hasRequiredSecrets = stripeSecretFields.every(
      (field) => !field.required || secretKeys.includes(field.key),
    );
    if (!hasRequiredSecrets) {
      return false;
    }

    // The public readiness read only knows which secret keys are present, so
    // the mode check runs where the decrypted value is available: the admin
    // save, enable and list paths. Those paths reject a mixed pair, so the
    // backoffice cannot produce one; only a row written around them can.
    const secretKey = secretValues?.secretKey;
    if (
      secretKey &&
      stripeKeyModesMatch(parsed.data.publishableKey, secretKey) !== true
    ) {
      return false;
    }

    return true;
  },
  adminForm: StripeIntegrationForm,
};
