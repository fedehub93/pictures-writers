"use client";

import "client-only";

import { useEffect } from "react";

import { useSidebar } from "@/shared/ui/sidebar";

import { PuckEditor } from "@/puck/editor-shell";
import type { SiteRegionMetadata } from "@/puck/metadata";
import { templateEditorConfig } from "@/puck/template/editor-config";

import { EMPTY_PUCK_DATA, PAGE_TYPE_LABELS } from "../../constants";
import { TemplateHeaderActions } from "../components/template-header-actions";
import type { TemplateEditorData } from "../types";

export const TemplateEditorView = ({
  template,
  metadata,
}: {
  template: TemplateEditorData;
  /**
   * Installation details the canvas previews through `puck.metadata`. Read on
   * the server so no block has to fetch settings from the browser.
   */
  metadata: SiteRegionMetadata;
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
      config={templateEditorConfig}
      metadata={metadata}
      rootLabel={template.name}
      header={{
        title: `${template.name} · ${PAGE_TYPE_LABELS[template.pageType].title}`,
        actions: <TemplateHeaderActions template={template} />,
        showPreview: true,
      }}
    />
  );
};
