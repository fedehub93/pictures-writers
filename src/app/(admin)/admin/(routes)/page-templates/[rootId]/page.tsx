import { notFound } from "next/navigation";

import { getSettings } from "@/data/settings";
import { requirePermission } from "@/shared/lib/auth-utils";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { buildMergedDynamicSources } from "@/shared/lib/dynamic-settings-sources";
import { buildDynamicPickerSources } from "@/shared/lib/dynamic-picker";

import { getLatestPublishedPosts, LATEST_POSTS_PREVIEW_LIMIT } from "@/modules/blog/posts/server/queries";
import { getCategoryOptions } from "@/modules/blog/categories/server/queries";
import { getPublishedReviews } from "@/modules/reviews/server/queries";
import { getSiteLayoutPreview } from "@/modules/site-regions/server/queries";
import { REVIEWS_MAX_LIMIT } from "@/modules/reviews/lib/published-reviews";
import { getProductCategoryOptions } from "@/modules/shop/product-categories/server/queries";
import {
  getLatestPublishedProducts,
  PRODUCTS_PREVIEW_LIMIT,
} from "@/modules/shop/products/server/queries";

import { LATEST_POSTS_COLLECTION } from "@/puck/blocks/LatestPosts/defaults";
import { PRODUCTS_COLLECTION } from "@/puck/blocks/Products/defaults";
import { REVIEWS_COLLECTION } from "@/puck/blocks/Reviews/defaults";
import { SIDEBAR_WIDGETS_COLLECTION } from "@/puck/blocks/WidgetSidebar/defaults";
import { loadSidebarWidgetSnapshot } from "@/puck/blocks/WidgetSidebar/snapshot";
import type { TemplateCanvasMetadata } from "@/puck/template/metadata";

import { parseTemplateSampleId } from "@/modules/templates/lib/template-sample-url";
import { getDynamicSourceDefinitionsForPageType } from "@/modules/templates/registry";
import { getTemplateEditorRecord } from "@/modules/templates/server/queries";
import { loadTemplateSample } from "@/modules/templates/server/template-sample";
import { TemplateEditorView } from "@/modules/templates/ui/views/template-editor-view";

interface TemplateEditorPageProps {
  params: Promise<{ rootId: string }>;
  searchParams: Promise<{ sample?: string | string[] | undefined }>;
}

const TemplateEditorPage = async ({
  params,
  searchParams,
}: TemplateEditorPageProps) => {
  // Opening the builder is the update surface, so the route gates on update:
  // a reader can list templates but never reach the canvas.
  const session = await requirePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE);
  const { rootId } = await params;
  const query = await searchParams;

  const template = await getTemplateEditorRecord(rootId);
  if (!template) {
    notFound();
  }

  // Read the regions once, when the builder opens: the template canvas draws
  // the same read-only Site layout preview as the page builder, and the user
  // id decides whether a draft region may be shown.
  const [settings, siteLayout] = await Promise.all([
    getSettings(),
    getSiteLayoutPreview({ userId: session.id }),
  ]);
  const sample = await loadTemplateSample(
    template.pageType,
    parseTemplateSampleId(query.sample),
  );
  const sources = buildMergedDynamicSources(settings, sample.entitySources);
  const definitions = getDynamicSourceDefinitionsForPageType(
    template.pageType,
    {
      productType: sample.productType ?? undefined,
      socials: settings.socials,
    },
  );

  const postCategorySlug =
    sample.category?.kind === "post" ? sample.category.slug : null;
  const productCategorySlug =
    sample.category?.kind === "product" ? sample.category.slug : null;
  const [
    latestPosts,
    latestProducts,
    blogCategories,
    productCategories,
    reviews,
    sidebarWidgets,
  ] = await Promise.all([
    getLatestPublishedPosts({
      limit: LATEST_POSTS_PREVIEW_LIMIT,
      categorySlug: postCategorySlug,
    }),
    getLatestPublishedProducts({
      limit: PRODUCTS_PREVIEW_LIMIT,
      categorySlug: productCategorySlug,
    }),
    getCategoryOptions(),
    getProductCategoryOptions(),
    getPublishedReviews({ limit: REVIEWS_MAX_LIMIT }),
    loadSidebarWidgetSnapshot(sample.postCategories ?? undefined),
  ]);

  const metadata: TemplateCanvasMetadata = {
    siteName: settings.siteName ?? undefined,
    logoUrl: settings.logoUrl ?? undefined,
    template: {
      body: sample.body,
      gallery: sample.gallery,
      category: sample.category,
      postCategories: sample.postCategories,
      post: sample.post,
      product: sample.product,
      sources,
      sample: sample.selected,
    },
    collections: {
      [LATEST_POSTS_COLLECTION]: {
        items: sample.category?.kind === "product" ? [] : latestPosts,
        options: { categories: blogCategories },
      },
      [PRODUCTS_COLLECTION]: {
        items: sample.category?.kind === "post" ? [] : latestProducts,
        options: { categories: productCategories },
      },
      [REVIEWS_COLLECTION]: {
        items: reviews,
      },
      [SIDEBAR_WIDGETS_COLLECTION]: {
        items: sidebarWidgets,
      },
    },
    dynamicValues: {
      sources: buildDynamicPickerSources(definitions, sources),
    },
  };

  return (
    <TemplateEditorView
      template={template}
      metadata={metadata}
      siteLayout={siteLayout}
      sampleOptions={sample.options}
      selectedSampleId={sample.selected?.id ?? null}
    />
  );
};

export default TemplateEditorPage;
