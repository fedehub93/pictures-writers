import "server-only";

import { getSettings } from "@/data/settings";

import type { DynamicSources } from "./dynamic-sources";
import { buildSettingsDynamicSources } from "./dynamic-settings-sources";
import { resolveDynamicValuesInPuckData } from "./resolve-dynamic-values";

/**
 * The settings-aware Dynamic-value pass every server render shares: a normal
 * Puck page passes no entity sources (settings-only vocabulary), a template
 * passes its entity sources on top of the settings. Keeping the merge and pass
 * in one place keeps the published page, draft preview and template render
 * from drifting on role precedence or pass order.
 */
export async function resolveDynamicValuesWithSettings<T>(
  puckData: T,
  entitySources?: DynamicSources,
): Promise<T> {
  const settings = await getSettings();
  const settingsSources = buildSettingsDynamicSources(settings);
  const sources: DynamicSources = entitySources
    ? { ...settingsSources, ...entitySources }
    : settingsSources;

  return resolveDynamicValuesInPuckData(puckData, sources);
}
