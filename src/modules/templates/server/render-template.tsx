import "server-only";

import type { Data } from "@puckeditor/core";
import type { ReactElement } from "react";

import { resolveSmartLinksInPuckData } from "@/modules/site-regions/server/resolve-link";

import type { SavedComponents } from "@/puck/config";
import { PuckRender } from "@/puck/render-config";
import { applyBlockDefaultsInPuckData } from "@/puck/lib/apply-block-defaults";
import type {
  TemplateCategoryContext,
  TemplateMetadata,
  TemplatePostCategories,
  TemplatePostContext,
  TemplateProductContext,
} from "@/puck/template/metadata";
import { hydratePuckForms } from "@/puck/utils/hydrate-puck-forms";

import type { DynamicSources } from "@/shared/lib/dynamic-sources";
import { resolveDynamicValuesWithSettings } from "@/shared/lib/resolve-dynamic-values-with-settings";

import type { Gallery, TiptapContent } from "@/types";

import type { ResolvedTemplate } from "./resolve-template";

const EMPTY_DOCUMENT: Data = { root: {}, content: [] };

/**
 * Render a published Page template as the route's page content.
 *
 * On top of the page hydration passes (forms, Smart links), the template's
 * document runs the value-based dynamic-value walk with its entity + settings
 * sources map (ADR-0059). The entity's TipTap body cannot be expressed as a
 * token, so it travels in Puck metadata for the Post body block; the returned
 * element is ready for the route to render.
 */
export async function renderTemplatePage({
  template,
  entitySources,
  body,
  gallery,
  category,
  postCategories,
  post,
  product,
}: {
  template: ResolvedTemplate;
  entitySources: DynamicSources;
  body?: TiptapContent | null;
  gallery?: Gallery[] | null;
  category?: TemplateCategoryContext | null;
  postCategories?: TemplatePostCategories | null;
  post?: TemplatePostContext | null;
  product?: TemplateProductContext | null;
}): Promise<ReactElement> {
  const stored = (template.puckData ?? EMPTY_DOCUMENT) as Data<SavedComponents>;
  const hydrated = await hydratePuckForms(stored);
  const withDefaults = applyBlockDefaultsInPuckData(hydrated);
  const withLinks = await resolveSmartLinksInPuckData(withDefaults);
  const resolved = await resolveDynamicValuesWithSettings(
    withLinks,
    entitySources,
  );
  const metadata: TemplateMetadata = {
    template: {
      body: body ?? null,
      gallery: gallery ?? [],
      category: category ?? null,
      postCategories: postCategories?.map(({ category }) => ({
        category: { id: category.id },
      })) ?? null,
      post: post ?? null,
      product: product ?? null,
    },
  };

  return <PuckRender initialData={resolved} metadata={metadata} />;
}
