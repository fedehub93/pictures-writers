import { redirect } from "next/navigation";

import { getSettings } from "@/data/settings";
import { normalizeOrigin } from "@/shared/lib/origin";
import { hasActiveAdministrator } from "@/modules/users/server/administrators";

import { FirstRunForm } from "./first-run-form";

// Whether the step is still open depends on the database, not on a build-time
// snapshot: a statically rendered page would keep offering the form after the
// first administrator exists.
export const dynamic = "force-dynamic";

export default async function FirstRunPage() {
  if (await hasActiveAdministrator()) {
    redirect("/sign-in");
  }

  const settings = await getSettings();
  const canonicalUrl = normalizeOrigin(process.env.BETTER_AUTH_URL) ?? "";

  return (
    <FirstRunForm
      defaultSiteName={settings.siteName ?? ""}
      defaultSiteUrl={canonicalUrl}
    />
  );
}
