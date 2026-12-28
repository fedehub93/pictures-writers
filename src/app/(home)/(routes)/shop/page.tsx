import { getSettings } from "@/data/settings";

import { ShopLanding } from "@/modules/shop/products";

const ShopPage = async () => {
  const { siteName } = await getSettings();

  return <ShopLanding siteName={siteName} />;
};

export default ShopPage;
