import { BLOCK_DEFAULT_PROPS } from "@/puck/blocks/defaults";

import { mergePropsWithDefaults } from "./merge-props";

/**
 * Apply each block's default props to a stored Puck document before the
 * public hydrate passes run.
 *
 * The public render config also merges defaults at render time, but that is
 * too late for default values that carry dynamic tokens: the resolver would
 * have already run over the stored document, leaving `{{ settings.* }}` in the
 * default copy. Merging first lets the same resolver resolve defaults exactly
 * as the canvas preview does.
 */
export function applyBlockDefaultsInPuckData<T>(puckData: T): T {
  return applyDefaultsNode(structuredClone(puckData)) as T;
}

function applyDefaultsNode(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(applyDefaultsNode);
  }

  if (!isPlainObject(node)) {
    return node;
  }

  if (
    typeof node.type === "string" &&
    isPlainObject(node.props) &&
    typeof node.props.id === "string"
  ) {
    const defaults = BLOCK_DEFAULT_PROPS[node.type];
    if (defaults) {
      node.props = mergePropsWithDefaults(defaults, node.props);
    }
  }

  for (const [key, value] of Object.entries(node)) {
    node[key] = applyDefaultsNode(value);
  }

  return node;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
