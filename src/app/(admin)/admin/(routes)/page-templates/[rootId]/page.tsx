import { notFound } from "next/navigation";

import { getSettings } from "@/data/settings";
import { requirePermission } from "@/shared/lib/auth-utils";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { buildMergedDynamicSources } from "@/shared/lib/dynamic-settings-sources";
import { buildDynamicPickerSources } from "@/shared/lib/dynamic-picker";

import type { SiteRegionMetadata } from "@/puck/metadata";
import type { TemplateMetadata } from "@/puck/template/metadata";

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
  await requirePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE);
  const { rootId } = await params;
  const query = await searchParams;

  const template = await getTemplateEditorRecord(rootId);
  if (!template) {
    notFound();
  }

  const settings = await getSettings();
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

  const metadata: SiteRegionMetadata & TemplateMetadata = {
    siteName: settings.siteName ?? undefined,
    logoUrl: settings.logoUrl ?? undefined,
    template: {
      body: sample.body,
      sources,
      sample: sample.selected,
    },
    dynamicValues: {
      sources: buildDynamicPickerSources(definitions, sources),
    },
  };

  return (
    <TemplateEditorView
      template={template}
      metadata={metadata}
      sampleOptions={sample.options}
      selectedSampleId={sample.selected?.id ?? null}
    />
  );
};

export default TemplateEditorPage;
