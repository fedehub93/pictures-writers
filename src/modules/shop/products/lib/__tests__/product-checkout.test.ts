import { describe, expect, it, vi } from "vitest";

import { submitProductCheckout } from "../product-checkout";

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    json: async () => body,
  } as Response;
}

describe("submitProductCheckout", () => {
  it("posts the product id and redirects to the hosted session URL", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ url: "https://checkout.stripe.com/c/pay/cs_test_1" }),
    );
    const redirect = vi.fn();

    const ok = await submitProductCheckout("product-root-1", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      redirect,
    });

    expect(ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: "product-root-1" }),
    });
    expect(redirect).toHaveBeenCalledWith(
      "https://checkout.stripe.com/c/pay/cs_test_1",
    );
  });

  it("fails without redirecting when the endpoint is not ok", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, false));
    const redirect = vi.fn();

    const ok = await submitProductCheckout("product-root-1", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      redirect,
    });

    expect(ok).toBe(false);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("fails without redirecting when the session URL is missing", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}));
    const redirect = vi.fn();

    const ok = await submitProductCheckout("product-root-1", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      redirect,
    });

    expect(ok).toBe(false);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("fails cleanly on a network error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    const redirect = vi.fn();

    const ok = await submitProductCheckout("product-root-1", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      redirect,
    });

    expect(ok).toBe(false);
    expect(redirect).not.toHaveBeenCalled();
  });
});
