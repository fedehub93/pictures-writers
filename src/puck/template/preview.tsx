import type { ComponentConfig } from "@puckeditor/core";

import { withDynamicPreview } from "@/puck/dynamic-preview";

/**
 * Template editor blocks resolve their plain props and whole-value unions
 * against the sample entity's sources with the same pure resolver the public
 * hydrate pass uses (ADR-0059). This is the shared canvas preview wrapper; the
 * template name stays for the template-specific callers and tests.
 */
export function withTemplateDynamicPreview(
  component: ComponentConfig<any>,
): ComponentConfig<any> {
  return withDynamicPreview(component);
}
