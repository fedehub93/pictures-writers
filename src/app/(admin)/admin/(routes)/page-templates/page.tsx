import { requirePermission } from "@/shared/lib/auth-utils";
import { PERMISSIONS } from "@/shared/lib/permissions";

import { listPageTemplateSections } from "@/modules/templates/server/queries";
import { PageTemplatesView } from "@/modules/templates/ui/views/page-templates-view";

const PageTemplatesPage = async () => {
  await requirePermission(PERMISSIONS.PAGE_TEMPLATES_READ);

  const sections = await listPageTemplateSections();

  return <PageTemplatesView sections={sections} />;
};

export default PageTemplatesPage;
