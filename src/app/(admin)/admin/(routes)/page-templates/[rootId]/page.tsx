import { notFound } from "next/navigation";

import { getSettings } from "@/data/settings";
import { requirePermission } from "@/shared/lib/auth-utils";
import { PERMISSIONS } from "@/shared/lib/permissions";

import { getTemplateEditorRecord } from "@/modules/templates/server/queries";
import { TemplateEditorView } from "@/modules/templates/ui/views/template-editor-view";

interface TemplateEditorPageProps {
  params: Promise<{ rootId: string }>;
}

const TemplateEditorPage = async ({ params }: TemplateEditorPageProps) => {
  // Opening the builder is the update surface, so the route gates on update:
  // a reader can list templates but never reach the canvas.
  await requirePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE);
  const { rootId } = await params;

  const template = await getTemplateEditorRecord(rootId);
  if (!template) {
    notFound();
  }

  const settings = await getSettings();

  return (
    <TemplateEditorView
      template={template}
      metadata={{
        siteName: settings.siteName ?? undefined,
        logoUrl: settings.logoUrl ?? undefined,
      }}
    />
  );
};

export default TemplateEditorPage;
