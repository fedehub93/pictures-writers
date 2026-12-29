import "server-only";

import { revalidateContent } from "@/shared/lib/revalidate-content";

import { TEMPLATE_PAGE_TYPE_REGISTRY, type TemplatePageTypeValue } from "../registry";

/**
 * Revalidate every route pattern a page type's templates can render
 * (ADR-0059). A template has no URL of its own, so invalidation is by type:
 * publishing, unpublishing, reassigning or deleting a template walks the
 * registry's declared patterns through the `template` scope, which replaces
 * every dynamic page of that type. The 24h ISR backstop covers anything a
 * pattern misses.
 */
export function revalidateTemplatePageType(
  pageType: TemplatePageTypeValue,
): void {
  for (const pattern of TEMPLATE_PAGE_TYPE_REGISTRY[pageType].routePatterns) {
    revalidateContent("template", pattern);
  }
}
