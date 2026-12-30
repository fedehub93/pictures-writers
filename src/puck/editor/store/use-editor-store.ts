import { create } from "zustand";

import type {
  StyleStateGroupKey,
  StyleStateName,
} from "@/puck/utils/style-tree";

export const ANIMATION_PREVIEW_GROUP = "animation" as const;

/**
 * A temporary hover preview group: one of the authored style groups or the
 * Animations field's own preview control. The animation group is session-only
 * and never enters the style tree or the Puck document.
 */
export type StyleStatePreviewGroupKey =
  | StyleStateGroupKey
  | typeof ANIMATION_PREVIEW_GROUP;

/**
 * The temporary authoring-state preview of the selected block.
 *
 * It is session state only: it never enters the Puck document and is cleared
 * when the selection moves or the field unmounts. Each eligible style group and
 * the animation preview control keep their own selection, and the block root
 * previews Hover while at least one of its groups is in Hover.
 */
export interface StyleStatePreview {
  blockId: string | null;
  groups: Partial<Record<StyleStatePreviewGroupKey, StyleStateName>>;
}

export const EMPTY_STYLE_STATE_PREVIEW: StyleStatePreview = {
  blockId: null,
  groups: {},
};

export function isHoverPreviewGroupActive(
  preview: StyleStatePreview,
  blockId: string | null | undefined,
  group: StyleStatePreviewGroupKey,
): boolean {
  if (!blockId || preview.blockId !== blockId) return false;

  return preview.groups[group] === "hover";
}

export function isHoverPreviewActive(
  preview: StyleStatePreview,
  blockId: string | null | undefined,
): boolean {
  if (!blockId || preview.blockId !== blockId) return false;

  return Object.values(preview.groups).some((state) => state === "hover");
}

interface EditorState {
  scale: number;
  isAutoZoom: boolean;
  /**
   * Draw the Site layout preview (Header and Footer regions) around the
   * document in the page and Page template editor canvases. Defaults to on and
   * is intentionally not persisted: it belongs to the current editing session
   * only.
   */
  showSiteLayout: boolean;
  /**
   * The text block whose editor is armed, if any. A locked text block behaves
   * like every other block (select and drag, no caret); arming it is the one
   * deliberate gesture that opens the inline editor.
   *
   * Session state, not document state: it is never persisted, never written to
   * the Puck data, and it names at most one block, so opening a second text
   * block closes the first. `null` means every text block is locked.
   */
  editingTextBlockId: string | null;
  /**
   * The temporary Hover preview for the selected block's style groups.
   * Session state, not document state: selecting Hover only marks the block
   * root through the editor gate and never writes the Puck data.
   */
  styleStatePreview: StyleStatePreview;
  setScale: (scale: number) => void;
  setIsAutoZoom: (status: boolean) => void;
  setShowSiteLayout: (show: boolean) => void;
  /** Arm one text block; arming a second one closes the first. */
  enterTextEditMode: (blockId: string) => void;
  /** Leave text editing mode, if any block is armed. */
  exitTextEditMode: () => void;
  /** Mark one preview group of a block as previewing a state, or back to Normal. */
  setStyleStatePreviewGroup: (
    blockId: string,
    group: StyleStatePreviewGroupKey,
    state: StyleStateName | null,
  ) => void;
  /** Forget one group's preview only when it still belongs to the block. */
  clearStyleStatePreviewGroup: (
    blockId: string,
    group: StyleStatePreviewGroupKey,
  ) => void;
  /** Clear every temporary Hover preview, e.g. when the selection moves. */
  clearStyleStatePreview: () => void;
}

export const useEditorStore = create<EditorState>()((set) => ({
  scale: 1,
  isAutoZoom: true,
  showSiteLayout: true,
  editingTextBlockId: null,
  styleStatePreview: EMPTY_STYLE_STATE_PREVIEW,
  setScale: (scale) => set({ scale }),
  setIsAutoZoom: (status) => set({ isAutoZoom: status }),
  setShowSiteLayout: (showSiteLayout) => set({ showSiteLayout }),
  enterTextEditMode: (editingTextBlockId) => set({ editingTextBlockId }),
  exitTextEditMode: () => set({ editingTextBlockId: null }),
  setStyleStatePreviewGroup: (blockId, group, state) =>
    set((current) => {
      const groups =
        current.styleStatePreview.blockId === blockId
          ? { ...current.styleStatePreview.groups }
          : {};

      if (state === null) delete groups[group];
      else groups[group] = state;

      return {
        styleStatePreview:
          Object.keys(groups).length > 0
            ? { blockId, groups }
            : { blockId: null, groups: {} },
      };
    }),
  clearStyleStatePreviewGroup: (blockId, group) =>
    set((current) => {
      if (current.styleStatePreview.blockId !== blockId) return current;

      const groups = { ...current.styleStatePreview.groups };
      delete groups[group];

      return {
        styleStatePreview:
          Object.keys(groups).length > 0
            ? { blockId, groups }
            : { blockId: null, groups: {} },
      };
    }),
  clearStyleStatePreview: () =>
    set({ styleStatePreview: { blockId: null, groups: {} } }),
}));
