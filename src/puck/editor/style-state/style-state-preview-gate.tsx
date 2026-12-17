"use client";

import "client-only";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  ComponentConfig,
  Config,
  PuckComponent,
  PuckContext,
} from "@puckeditor/core";

import {
  isHoverPreviewActive,
  useEditorStore,
  type StyleStatePreview,
} from "@/puck/editor/store/use-editor-store";

/**
 * Marks a block root whose style group or hover-triggered animation is
 * temporarily previewing Hover.
 *
 * The marker is written imperatively from the editor store, only inside the
 * canvas, so selecting Hover or the Animations hover preview never re-renders
 * the block and never enters the Puck document. `puck-base.css` reads the
 * attribute on the root in place of the published `:hover` pseudo-class, so the
 * preview consumes the same saved Style variables and animation preset rules
 * the public page uses.
 */
export const STYLE_PREVIEW_STATE_ATTRIBUTE = "data-puck-state";

function applyPreview(
  root: Element,
  preview: StyleStatePreview,
  blockId: string,
) {
  if (isHoverPreviewActive(preview, blockId)) {
    root.setAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE, "hover");
  } else {
    root.removeAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE);
  }
}

/**
 * Wrap an editor component so the selected block root reflects the active
 * Hover preview without putting editor state in the document or markup.
 *
 * Like the text-edit gate, the wrapper is hook-free on the read-only/public
 * path (`puck.isEditing` false): only the canvas carries the store subscription
 * and the imperative attribute.
 */
export function withStyleStatePreview(
  config: ComponentConfig<any>,
): ComponentConfig<any> {
  const Render = config.render;

  const PreviewRender: PuckComponent<any> = (props) =>
    props.puck?.isEditing ? (
      <StyleStatePreviewGate blockProps={props} Render={Render} />
    ) : (
      <Render {...props} />
    );

  return { ...config, render: PreviewRender };
}

export function withStyleStatePreviews(
  components: Config["components"],
): Config["components"] {
  return Object.fromEntries(
    Object.entries(components).map(([name, config]) => [
      name,
      withStyleStatePreview(config as ComponentConfig<any>),
    ]),
  ) as Config["components"];
}

type GatedBlockProps = Record<string, any> & {
  id: string;
  puck: PuckContext;
};

interface StylePreviewGateProps {
  blockProps: GatedBlockProps;
  Render: PuckComponent<any>;
}

/**
 * The root ref is still Puck's drag/selection ref: this gate only observes the
 * element it receives, then forwards it unchanged.
 */
export function StyleStatePreviewGate({
  blockProps,
  Render,
}: StylePreviewGateProps) {
  const id = blockProps.id;
  const dragRef = blockProps.puck.dragRef;
  const rootNodeRef = useRef<Element | null>(null);
  const dragRefRef = useRef(dragRef);

  useEffect(() => {
    dragRefRef.current = dragRef;
  }, [dragRef]);

  const [root, setRoot] = useState<Element | null>(null);

  const setRootNode = useCallback((element: Element | null) => {
    const next = element ?? null;

    if (rootNodeRef.current !== next) {
      rootNodeRef.current = next;
      setRoot(next);
    }

    dragRefRef.current?.(element);
  }, []);

  useEffect(() => {
    if (!root) return;

    const sync = (preview: StyleStatePreview) => {
      applyPreview(root, preview, id);
    };

    sync(useEditorStore.getState().styleStatePreview);

    const unsubscribe = useEditorStore.subscribe((state, previous) => {
      if (state.styleStatePreview === previous.styleStatePreview) return;

      sync(state.styleStatePreview);
    });

    return () => {
      unsubscribe();
      root.removeAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE);
    };
  }, [root, id]);

  return (
    <Render
      {...blockProps}
      puck={{ ...blockProps.puck, dragRef: setRootNode }}
    />
  );
}
