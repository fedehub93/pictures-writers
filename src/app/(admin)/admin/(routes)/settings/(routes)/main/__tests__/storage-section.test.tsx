// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { SettingsProvider } from "@/app/(admin)/admin/(routes)/settings/_components/providers/settings-provider";

import MainSettingsForm from "../_components/main-settings-form";

const LOCAL_ROOT = "/srv/pictures-writers/.media-storage";

function settingsWith(storageDriver: string | null) {
  return {
    siteName: "Pictures Writers",
    siteUrl: "https://pictureswriters.test",
    logoUrl: null,
    deployWebhookUrl: null,
    timezone: "Europe/Rome",
    mediaQuotaMb: 5120,
    publicOriginReserveMb: 512,
    storageDriver,
  };
}

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

function mount(storageDriver: string | null = "local") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root!.render(
      <SettingsProvider settings={settingsWith(storageDriver)}>
        <MainSettingsForm localRoot={LOCAL_ROOT} />
      </SettingsProvider>,
    );
  });

  return container;
}

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
});

describe("Settings storage section", () => {
  it("reports the stored driver and the local root as values, not controls", () => {
    const scope = mount("local");
    const text = scope.textContent ?? "";

    expect(text).toContain("Storage");
    expect(text).toContain("Active driver");
    expect(text).toContain("Local disk");
    expect(text).toContain("Local root");
    expect(text).toContain(LOCAL_ROOT);

    // The driver is rendered as prose, not as a form control: an editor of
    // this page cannot choose it, because one driver is not a choice.
    const driverValues = Array.from(scope.querySelectorAll("p")).filter(
      (element) => element.textContent === "Local disk",
    );
    expect(driverValues).toHaveLength(1);
    expect(
      scope.querySelector('[name="storageDriver"], input[value="local"]'),
    ).toBeNull();
    expect(
      Array.from(scope.querySelectorAll('[role="combobox"]')).some((element) =>
        (element.textContent ?? "").includes("Local disk"),
      ),
    ).toBe(false);
  });

  it("shows the remaining driver when the record names the removed provider", () => {
    const text = mount("uploadthing").textContent ?? "";

    expect(text).toContain("Active driver");
    expect(text).toContain("Local disk");
  });

  it("keeps quota and reserve in the section and names the audit command", () => {
    const text = mount().textContent ?? "";

    expect(text).toContain("Media quota (MB)");
    expect(text).toContain("Public upload reserve (MB)");
    expect(text).toContain("npm run media:audit");
    expect(text).toContain("after any storage change");
  });
});
