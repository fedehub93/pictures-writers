import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { HydrateClient } from "@/trpc/server";

import { requireAdminAuth } from "@/shared/lib/auth-utils";
import { getSettings } from "@/data/settings";
import { buildSettingsDynamicPickerMetadata } from "@/shared/lib/dynamic-settings-sources";

import { prefetchPageById } from "@/modules/pages/server";
import { getSiteLayoutPreview } from "@/modules/site-regions/server/queries";
import { getCategoryOptions } from "@/modules/blog/categories/server/queries";
import {
  getLatestPublishedPosts,
  LATEST_POSTS_PREVIEW_LIMIT,
} from "@/modules/blog/posts/server/queries";
import { getPublishedReviews } from "@/modules/reviews/server/queries";
import { REVIEWS_MAX_LIMIT } from "@/modules/reviews/lib/published-reviews";
import { getProductCategoryOptions } from "@/modules/shop/product-categories/server/queries";
import {
  getLatestPublishedProducts,
  PRODUCTS_PREVIEW_LIMIT,
} from "@/modules/shop/products/server/queries";
import { LATEST_POSTS_COLLECTION } from "@/puck/blocks/LatestPosts/defaults";
import { PRODUCTS_COLLECTION } from "@/puck/blocks/Products/defaults";
import { REVIEWS_COLLECTION } from "@/puck/blocks/Reviews/defaults";

import {
  PageBuilderView,
  PageBuilderViewError,
  PageBuilderViewLoading,
} from "@/modules/pages";

const PageIdPage = async ({
  params,
}: {
  params: Promise<{ rootId: string }>;
}) => {
  const session = await requireAdminAuth();

  const { rootId } = await params;
  prefetchPageById(rootId);

  // Read the regions once, when the builder opens: the Site layout preview is
  // a snapshot of the layout, not a live subscription. The user id decides
  // whether a draft region may be shown.
  // Dynamic collection blocks preview a server snapshot of the same public
  // query. It is read here, once, when the builder opens: the canvas never
  // fetches collection data from the browser.
  const [
    siteLayout,
    settings,
    latestPosts,
    latestProducts,
    categories,
    productCategories,
    reviews,
  ] = await Promise.all([
    getSiteLayoutPreview({ userId: session.id }),
    getSettings(),
    getLatestPublishedPosts({ limit: LATEST_POSTS_PREVIEW_LIMIT }),
    getLatestPublishedProducts({ limit: PRODUCTS_PREVIEW_LIMIT }),
    getCategoryOptions(),
    getProductCategoryOptions(),
    getPublishedReviews({ limit: REVIEWS_MAX_LIMIT }),
  ]);

  const dynamicValues = buildSettingsDynamicPickerMetadata(settings);

  return (
    <HydrateClient>
      <Suspense fallback={<PageBuilderViewLoading />}>
        <ErrorBoundary fallback={<PageBuilderViewError />}>
          <PageBuilderView
            rootId={rootId}
            siteLayout={siteLayout}
            metadata={{
              siteName: settings.siteName ?? undefined,
              logoUrl: settings.logoUrl ?? undefined,
              dynamicValues,
              collections: {
                [LATEST_POSTS_COLLECTION]: {
                  items: latestPosts,
                  options: { categories },
                },
                [PRODUCTS_COLLECTION]: {
                  items: latestProducts,
                  options: { categories: productCategories },
                },
                [REVIEWS_COLLECTION]: {
                  items: reviews,
                },
              },
            }}
          />
        </ErrorBoundary>
      </Suspense>
    </HydrateClient>
  );
};

export default PageIdPage;
