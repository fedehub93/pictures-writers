import { useCallback, useEffect } from "react";

import {
  isHoverPreviewGroupActive,
  useEditorStore,
  type StyleStatePreviewGroupKey,
} from "@/puck/editor/store/use-editor-store";
import type { StyleStateName } from "@/puck/utils/style-tree";

/**
 * Own one group's session-only Hover preview for the selected block.
 *
 * A group remembers its preview while it stays selected on the same block and
 * drops it as soon as the selection moves or the field unmounts, so no other
 * block or preview surface inherits a stale `data-puck-state="hover"` marker.
 */
export function useStyleStatePreviewGroup(
  blockId: string | null,
  group: StyleStatePreviewGroupKey,
) {
  const active = useEditorStore((state) =>
    isHoverPreviewGroupActive(state.styleStatePreview, blockId, group),
  );

  const setPreview = useCallback(
    (state: StyleStateName | null) => {
      if (!blockId) return;

      useEditorStore
        .getState()
        .setStyleStatePreviewGroup(blockId, group, state);
    },
    [blockId, group],
  );

  useEffect(() => {
    if (!blockId) return;

    return () => {
      useEditorStore
        .getState()
        .clearStyleStatePreviewGroup(blockId, group);
    };
  }, [blockId, group]);

  return { active, setPreview };
}
