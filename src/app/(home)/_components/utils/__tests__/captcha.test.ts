import { afterEach, describe, expect, it, vi } from "vitest";

import { getCaptchaToken } from "../captcha";

describe("getCaptchaToken", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the site key resolved at render, not an environment variable", async () => {
    const execute = vi.fn(async (siteKey: string) => `token:${siteKey}`);
    vi.stubGlobal("window", {
      grecaptcha: { ready: (callback: () => void) => callback(), execute },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    });

    await expect(getCaptchaToken("prop-key", "submit_form")).resolves.toBe(
      "token:prop-key",
    );
    expect(execute).toHaveBeenCalledWith("prop-key", {
      action: "submit_form",
    });
  });

  it("returns null when the resolved site key is missing", async () => {
    vi.stubGlobal("window", {});

    await expect(getCaptchaToken(undefined, "submit_form")).resolves.toBeNull();
  });

  it("returns null when the resolved site key is empty", async () => {
    vi.stubGlobal("window", {});

    await expect(getCaptchaToken("", "submit_form")).resolves.toBeNull();
  });
});
