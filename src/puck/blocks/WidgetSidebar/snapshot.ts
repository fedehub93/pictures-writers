import "server-only";

import { WidgetSection, WidgetType } from "@/generated/prisma";

import { getSettings } from "@/data/settings";
import {
  getWidgetCategories,
  getWidgetPosts,
  getWidgetProducts,
  getWidgetSocials,
} from "@/data/widget";
import { db } from "@/shared/lib/db";
import {
  isWidgetCategoryMetadata,
  isWidgetPostMetadata,
  isWidgetProductMetadata,
  isWidgetSocialMetadata,
} from "@/type-guards";

import type { TemplatePostCategories } from "@/puck/template/metadata";

import type { SidebarWidgetSnapshot } from "./types";

/** Read the enabled `POST_SIDEBAR` widgets in their editorial `sort` order. */
export async function loadEnabledSidebarWidgets() {
  return db.widget.findMany({
    where: {
      section: WidgetSection.POST_SIDEBAR,
      isEnabled: true,
    },
    orderBy: { sort: "asc" },
  });
}

/**
 * Resolve the enabled `POST_SIDEBAR` widgets to the data their views render.
 * Used by the template builder's server-side canvas snapshot, and by the
 * public block render for the same query and ordering contract.
 */
export async function loadSidebarWidgetSnapshot(
  postCategories?: TemplatePostCategories,
): Promise<SidebarWidgetSnapshot[]> {
  const widgets = await loadEnabledSidebarWidgets();

  const snapshot: SidebarWidgetSnapshot[] = [];

  for (const widget of widgets) {
    if (!widget.metadata) continue;

    if (widget.metadata.type === WidgetType.SEARCH_BOX) {
      snapshot.push({ id: widget.id, kind: "search" });
      continue;
    }

    if (isWidgetPostMetadata(widget.metadata)) {
      const posts = await getWidgetPosts({
        postType: widget.metadata.postType,
        posts: widget.metadata.posts,
        postCategories,
        categoryFilter: widget.metadata.categoryFilter,
        categories: widget.metadata.categories,
        limit: widget.metadata.limit,
      });

      snapshot.push({
        id: widget.id,
        kind: "post",
        label: widget.metadata.label,
        posts: posts.map((post) => ({
          rootId: post.rootId,
          slug: post.slug,
          title: post.title,
          imageCover: post.imageCover
            ? { url: post.imageCover.url, altText: post.imageCover.altText }
            : null,
        })),
      });
      continue;
    }

    if (isWidgetCategoryMetadata(widget.metadata)) {
      const categories = await getWidgetCategories({
        categoryType: widget.metadata.categoryType,
        limit: widget.metadata.limit,
      });

      snapshot.push({
        id: widget.id,
        kind: "category",
        label: widget.metadata.label,
        categories: categories.map((category) => ({
          title: category.title,
          slug: category.slug,
        })),
      });
      continue;
    }

    if (isWidgetProductMetadata(widget.metadata)) {
      const products = await getWidgetProducts({
        productType: widget.metadata.productType,
        products: widget.metadata.products,
        limit: widget.metadata.limit,
      });

      snapshot.push({
        id: widget.id,
        kind: "product",
        label: widget.metadata.label,
        products: products.map((product) => ({
          title: product.title,
          slug: product.slug,
          type: product.type,
          price: product.price,
          category: product.category
            ? { slug: product.category.slug }
            : null,
          imageCover: product.imageCover
            ? { url: product.imageCover.url }
            : null,
          metadata: product.metadata,
          ...("availableSeats" in product
            ? { availableSeats: product.availableSeats }
            : {}),
        })),
      });
      continue;
    }

    if (isWidgetSocialMetadata(widget.metadata)) {
      const [socials, settings] = await Promise.all([
        getWidgetSocials({ socials: widget.metadata.socials }),
        getSettings(),
      ]);

      snapshot.push({
        id: widget.id,
        kind: "social",
        label: widget.metadata.label,
        socials: socials.flatMap((social) =>
          social.url ? [{ key: social.key, url: social.url }] : [],
        ),
        contactEmail: settings.contactEmail,
      });
    }
  }

  return snapshot;
}
