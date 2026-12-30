export const PRODUCT_CHECKOUT_ERROR_MESSAGE = "Qualcosa è andato storto!";

export type ProductCheckoutOptions = {
  fetchImpl?: typeof fetch;
  redirect?: (url: string) => void;
};

/**
 * Posts the product id to the checkout endpoint and redirects the browser to
 * the Stripe hosted session it returns. Returns `false` on any failed request
 * so the Action button can show the same error toast as the legacy BuyButton.
 */
export async function submitProductCheckout(
  productId: string,
  options: ProductCheckoutOptions = {},
): Promise<boolean> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const redirect =
    options.redirect ??
    ((url: string) => {
      window.location.assign(url);
    });

  try {
    const response = await fetchImpl("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId }),
    });

    if (!response.ok) return false;

    const data: { url?: string } | null = await response
      .json()
      .catch(() => null);

    if (!data?.url) return false;

    redirect(data.url);
    return true;
  } catch {
    return false;
  }
}
