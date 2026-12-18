"use client";
import "client-only";

import { createLayoutGroupField } from "@/puck/fields/layout";

import { ContainerLinkEditor } from "./ui/container-link-editor";

/**
 * Layout accordion for the Container: the shared container controls, the
 * optional HTML tag choice and, while the tag is `a`, the whole-block Smart
 * link controls directly under the tag select.
 */
export const containerLayoutGroupField = createLayoutGroupField({
  showHtmlTag: true,
  renderAfterHtmlTag: () => <ContainerLinkEditor />,
});
