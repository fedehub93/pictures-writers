import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it } from "vitest";

import type { IntegrationListItem } from "@/modules/integrations/lib";

import { IntegrationStatusBadge } from "../integration-status";

function integration(
  overrides: Partial<IntegrationListItem> = {},
): IntegrationListItem {
  return {
    provider: "stripe",
    isEnabled: false,
    config: {},
    secrets: [],
    canEnable: false,
    hasConnectionTest: false,
    lastTestedAt: null,
    lastTestStatus: null,
    ...overrides,
  };
}

describe("IntegrationStatusBadge", () => {
  it("reports an enabled, complete integration as ready", () => {
    const markup = renderToStaticMarkup(
      <IntegrationStatusBadge
        integration={integration({ isEnabled: true, canEnable: true })}
      />,
    );

    expect(markup).toContain("Ready");
  });

  it("reports a configured but disabled integration", () => {
    const markup = renderToStaticMarkup(
      <IntegrationStatusBadge
        integration={integration({ isEnabled: false, canEnable: true })}
      />,
    );

    expect(markup).toContain("Disabled");
  });

  it("reports an integration with no configuration as not configured", () => {
    const markup = renderToStaticMarkup(
      <IntegrationStatusBadge
        integration={integration({ isEnabled: false, canEnable: false })}
      />,
    );

    expect(markup).toContain("Not configured");
  });

  it("reports an enabled integration that lost a required value as incomplete", () => {
    const markup = renderToStaticMarkup(
      <IntegrationStatusBadge
        integration={integration({ isEnabled: true, canEnable: false })}
      />,
    );

    expect(markup).toContain("Incomplete");
  });
});
