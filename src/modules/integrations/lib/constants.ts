export const INTEGRATION_PROVIDER_RESEND = "resend";
export const INTEGRATION_PROVIDER_IUBENDA = "iubenda";
export const INTEGRATION_PROVIDER_GTM = "gtm";
export const INTEGRATION_PROVIDER_STRIPE = "stripe";

export const INTEGRATION_PROVIDERS = [
  INTEGRATION_PROVIDER_RESEND,
  INTEGRATION_PROVIDER_IUBENDA,
  INTEGRATION_PROVIDER_GTM,
  INTEGRATION_PROVIDER_STRIPE,
] as const;

export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export function isIntegrationProvider(value: string): value is IntegrationProvider {
  return INTEGRATION_PROVIDERS.includes(value as IntegrationProvider);
}
