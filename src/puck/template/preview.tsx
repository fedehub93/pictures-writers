/* eslint-disable @typescript-eslint/no-explicit-any -- Puck's ComponentConfig generic is invariant; the editor shell's gate and style wrappers use the same erased signature. */
import type {
  ComponentConfig,
  PuckComponent,
  PuckContext,
} from "@puckeditor/core";
import { isValidElement, type ReactNode } from "react";

import { resolveDynamicValuesInPuckData } from "@/shared/lib/resolve-dynamic-values";

import { readTemplateSources } from "./metadata";

/**
 * Make one template-editor block resolve its props against the sample entity's
 * sources map before rendering, through the exact pure resolver the public
 * hydrate pass uses (ADR-0059). The resolution happens at the block boundary
 * because the canvas renders authored props one block at a time; both paths
 * call the same resolver over the same map, so canvas and page cannot
 * disagree.
 *
 * Puck's field transforms hand some props to the block as React nodes or
 * functions (the inline rich-text editor, slot renderers), not plain stored
 * data. Those are editor infrastructure and are passed through untouched:
 * resolving them would either fail to clone or replace the live field with
 * resolved sample text. Content-field token decoration belongs to the picker's
 * editor work; plain props and whole-value image/link unions resolve here.
 */
export function withTemplateDynamicPreview(
  component: ComponentConfig<any>,
): ComponentConfig<any> {
  const Render = component.render as unknown as (
    props: Record<string, unknown>,
  ) => ReactNode;

  const PreviewRender: PuckComponent<any> = (
    props: Record<string, unknown> & { puck?: PuckContext },
  ) => {
    const { puck, ...rest } = props;
    const sources = readTemplateSources(puck?.metadata);
    const plainProps: Record<string, unknown> = {};
    const editorProps: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(rest)) {
      if (isEditorValue(value)) {
        editorProps[key] = value;
      } else {
        plainProps[key] = value;
      }
    }

    let resolvedProps = plainProps;
    try {
      resolvedProps = resolveDynamicValuesInPuckData(plainProps, sources);
    } catch {
      // Keep the authored props if an editor-injected value cannot be cloned.
    }

    return <Render {...editorProps} {...resolvedProps} puck={puck} />;
  };

  return { ...component, render: PreviewRender };
}

function isEditorValue(value: unknown): boolean {
  return (
    typeof value === "function" ||
    typeof value === "symbol" ||
    isValidElement(value)
  );
}
