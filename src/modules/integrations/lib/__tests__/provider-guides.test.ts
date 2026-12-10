import { describe, expect, it } from "vitest";

import { INTEGRATION_PROVIDERS } from "../constants";
import { PROVIDER_SETUP_GUIDES } from "../provider-guides";

describe("provider setup guides", () => {
  it("covers every integration provider in the catalog", () => {
    expect(Object.keys(PROVIDER_SETUP_GUIDES).sort()).toEqual(
      [...INTEGRATION_PROVIDERS].sort(),
    );
  });

  it("tells the admin everything Resend requires for send and receive", () => {
    const guide = PROVIDER_SETUP_GUIDES.resend;
    expect(guide).not.toBeNull();

    const text = JSON.stringify(guide);
    expect(text).toContain("email.received");
    expect(text).toContain("/api/webhooks/resend/");
    expect(text).toContain("Integrations");
    expect(text).toContain("signing secret");
    expect(text).toMatch(/receiving/i);
    expect(text).toMatch(/MX/);
  });

  it("tells the admin to keep the Iubenda GTM template active", () => {
    const guide = PROVIDER_SETUP_GUIDES.iubenda;
    expect(guide).not.toBeNull();

    const text = JSON.stringify(guide);
    expect(text).toContain("Consent Initialization");
    expect(text).toMatch(/Denied/i);
    expect(text).toMatch(/pause/i);
  });

  it("tells the admin where the GTM container id comes from and who owns consent", () => {
    const guide = PROVIDER_SETUP_GUIDES.gtm;
    expect(guide).not.toBeNull();

    const text = JSON.stringify(guide);
    expect(text).toContain("GTM-XXXXXXX");
    expect(text).toMatch(/container id/i);
    expect(text).toContain("GA4");
    expect(text).toMatch(/tags/i);
    expect(text).toContain("Consent Mode");
    expect(text).toMatch(/Iubenda/i);
  });

  it("tells the admin everything Stripe requires for a hosted checkout", () => {
    const guide = PROVIDER_SETUP_GUIDES.stripe;
    expect(guide).not.toBeNull();

    const text = JSON.stringify(guide);
    expect(text).toContain("pk_test_");
    expect(text).toContain("sk_test_");
    expect(text).toContain("whsec_");
    expect(text).toContain("/api/webhooks/stripe/");
    expect(text).toContain("checkout.session.completed");
    expect(text).toMatch(/hosted checkout/i);
    expect(text).toMatch(/test or live mode/i);
  });
});
