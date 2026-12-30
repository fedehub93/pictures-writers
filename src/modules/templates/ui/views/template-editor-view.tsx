"use client";

import "client-only";

import { useEffect } from "react";

import { useSidebar } from "@/shared/ui/sidebar";

import type { SiteLayoutPreview } from "@/modules/site-regions/lib/site-layout-preview";

import { PuckEditor } from "@/puck/editor-shell";
import type { TemplateCanvasMetadata } from "@/puck/template/metadata";
import { getTemplateEditorConfig } from "@/puck/template/editor-config";

import { EMPTY_PUCK_DATA, PAGE_TYPE_LABELS } from "../../constants";
import { TemplateHeaderActions } from "../components/template-header-actions";
import type {
  TemplateEditorData,
  TemplateSampleOption,
} from "../types";

export const TemplateEditorView = ({
  template,
  metadata,
  siteLayout,
  sampleOptions,
  selectedSampleId,
}: {
  template: TemplateEditorData;
  /**
   * Installation details and the sample entity snapshot the canvas previews
   * through `puck.metadata`. Read on the server so no block has to fetch them
   * from the browser.
   */
  metadata: TemplateCanvasMetadata;
  /**
   * Header and Footer documents the canvas draws read-only around the
   * template content, the same Site layout preview as the page builder. Read
   * on the server so the builder never fetches a region document from the
   * browser.
   */
  siteLayout: SiteLayoutPreview;
  sampleOptions: readonly TemplateSampleOption[];
  selectedSampleId: string | null;
}) => {
  const { setOpen } = useSidebar();

  // Collapse the admin sidebar once, so the editor gets the whole viewport.
  // Intentionally mount-only: `setOpen` changes identity every time the
  // sidebar state changes, so depending on it would re-run the timer on each
  // toggle and close the sidebar right after the user opens it.
  useEffect(() => {
    const timeout = setTimeout(() => {
      setOpen(false);
    }, 50);

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only: see comment above
  }, []);

  return (
    <PuckEditor
      initialData={{
        puckData: template.version.puckData ?? EMPTY_PUCK_DATA,
      }}
      config={getTemplateEditorConfig(template.pageType)}
      metadata={metadata}
      siteLayout={siteLayout}
      rootLabel={template.name}
      header={{
        title: `${template.name} · ${PAGE_TYPE_LABELS[template.pageType].title}`,
        actions: (
          <TemplateHeaderActions
            template={template}
            sampleOptions={sampleOptions}
            selectedSampleId={selectedSampleId}
          />
        ),
        showPreview: true,
      }}
    />
  );
};
