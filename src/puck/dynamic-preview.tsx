/* eslint-disable @typescript-eslint/no-explicit-any -- Puck's ComponentConfig generic is invariant; the editor shell's gate and style wrappers use the same erased signature. */
import type {
  ComponentConfig,
  Config,
  Metadata,
  PuckComponent,
  PuckContext,
} from "@puckeditor/core";
import { isValidElement, type ReactNode } from "react";

import type { DynamicSources } from "@/shared/lib/dynamic-sources";
import { resolveDynamicValuesInPuckData } from "@/shared/lib/resolve-dynamic-values";

import { readDynamicPickerValues } from "@/puck/fields/dynamic-values/metadata";
import { readTemplateSources } from "@/puck/template/metadata";

const DYNAMIC_PREVIEW_MARKER = "__dynamicValuesPreview";

type DynamicPreviewConfig = ComponentConfig<any> & {
  [DYNAMIC_PREVIEW_MARKER]?: boolean;
};

/**
 * The sources a canvas block resolves against: a Page template's entity +
 * settings sample map, or a normal Page's settings-only map. Both come from
 * the same server snapshot the public pass uses.
 */
export function readPreviewDynamicSources(
  metadata: Metadata | undefined,
): DynamicSources {
  const templateSources = readTemplateSources(metadata);
  if (Object.keys(templateSources).length > 0) return templateSources;
  return readDynamicPickerValues(metadata);
}

/**
 * Make a block resolve its plain props and whole-value dynamic unions against
 * the metadata sources before rendering, through the exact pure resolver the
 * public hydrate pass uses (ADR-0059). Puck's transformed editor props (the
 * live rich-text field, slot renderers) pass through untouched so editing
 * fields never receive resolved sample text.
 */
export function withDynamicPreview(
  component: ComponentConfig<any>,
): ComponentConfig<any> {
  const Render = component.render as unknown as (
    props: Record<string, unknown>,
  ) => ReactNode;

  const PreviewRender: PuckComponent<any> = (
    props: Record<string, unknown> & { puck?: PuckContext },
  ) => {
    const sources = readPreviewDynamicSources(props.puck?.metadata);
    if (Object.keys(sources).length === 0) {
      return <Render {...props} />;
    }

    const { puck, ...rest } = props;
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

  return {
    ...component,
    render: PreviewRender,
    [DYNAMIC_PREVIEW_MARKER]: true,
  } as DynamicPreviewConfig;
}

/** Wrap every editor component that does not already carry the preview wrapper. */
export function withDynamicPreviewComponents(
  components: Config["components"],
): Config["components"] {
  return Object.fromEntries(
    Object.entries(components).map(([name, component]) => {
      if ((component as DynamicPreviewConfig)[DYNAMIC_PREVIEW_MARKER]) {
        return [name, component];
      }
      return [name, withDynamicPreview(component as ComponentConfig<any>)];
    }),
  ) as Config["components"];
}

function isEditorValue(value: unknown): boolean {
  return (
    typeof value === "function" ||
    typeof value === "symbol" ||
    isValidElement(value)
  );
}
