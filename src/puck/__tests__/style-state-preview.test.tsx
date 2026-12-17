// @vitest-environment happy-dom
import type { ComponentConfig, PuckContext } from "@puckeditor/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import {
  ANIMATION_PREVIEW_GROUP,
  useEditorStore,
} from "../editor/store/use-editor-store";
import {
  STYLE_PREVIEW_STATE_ATTRIBUTE,
  StyleStatePreviewGate,
  withStyleStatePreview,
} from "../editor/style-state/style-state-preview-gate";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function cleanup() {
  if (root) act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
  useEditorStore.getState().clearStyleStatePreview();
}

afterEach(cleanup);

async function mount(node: React.ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);

  await act(async () => {
    root!.render(node);
  });

  return host;
}

function ProbeRender(_props: Record<string, unknown> & { puck?: PuckContext }) {
  return <div ref={_props.puck?.dragRef} data-probe-root />;
}

function NestedDecorationProbeRender(
  _props: Record<string, unknown> & { puck?: PuckContext },
) {
  return (
    <div ref={_props.puck?.dragRef} data-probe-nested-root>
      <span className="puck-deco" data-probe-child />
    </div>
  );
}

function gatedElement(
  render: ComponentConfig<any>["render"],
  id: string,
  props: Record<string, unknown> = {},
) {
  return (
    <StyleStatePreviewGate
      blockProps={{ id, ...props, puck: PUCK }}
      Render={render as never}
    />
  );
}

describe("Style state preview gate", () => {
  it("marks only the selected block root while its group previews Hover", async () => {
    const hostA = await mount(
      <>
        {gatedElement(ProbeRender, "block-a")}
        {gatedElement(ProbeRender, "block-b")}
      </>,
    );
    const [blockA, blockB] = Array.from(
      hostA.querySelectorAll("[data-probe-root]"),
    );

    expect(blockA.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);
    expect(blockB.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);

    act(() => {
      useEditorStore
        .getState()
        .setStyleStatePreviewGroup("block-a", "decoration", "hover");
    });

    expect(blockA.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");
    expect(blockB.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);

    act(() => {
      useEditorStore.getState().clearStyleStatePreview();
    });

    expect(blockA.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);
  });

  it("keeps group selections independent and previews while any group is Hover", async () => {
    const hostEl = await mount(gatedElement(ProbeRender, "block-a"));
    const rootEl = hostEl.querySelector("[data-probe-root]")!;

    act(() => {
      const store = useEditorStore.getState();
      store.setStyleStatePreviewGroup("block-a", "decoration", "hover");
      store.setStyleStatePreviewGroup("block-a", "typography", "hover");
      store.setStyleStatePreviewGroup("block-a", "decoration", null);
    });

    expect(useEditorStore.getState().styleStatePreview.groups).toEqual({
      typography: "hover",
    });
    expect(rootEl.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");
  });

  it("marks only the block root, never a decorated child", async () => {
    const hostEl = await mount(
      gatedElement(NestedDecorationProbeRender, "nested-a"),
    );
    const rootEl = hostEl.querySelector("[data-probe-nested-root]")!;
    const child = hostEl.querySelector("[data-probe-child]")!;

    act(() => {
      useEditorStore
        .getState()
        .setStyleStatePreviewGroup("nested-a", "decoration", "hover");
    });

    expect(rootEl.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");
    expect(child.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);
  });

  it("marks the selected root for the animation preview group and clears only that group", async () => {
    const hostA = await mount(
      <>
        {gatedElement(ProbeRender, "block-a")}
        {gatedElement(ProbeRender, "block-b")}
      </>,
    );
    const [blockA, blockB] = Array.from(
      hostA.querySelectorAll("[data-probe-root]"),
    );

    act(() => {
      useEditorStore
        .getState()
        .setStyleStatePreviewGroup("block-a", ANIMATION_PREVIEW_GROUP, "hover");
    });

    expect(blockA.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");
    expect(blockB.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);

    // Animation and style-state previews compose: clearing one keeps the marker
    // while the other still asks for hover.
    act(() => {
      const store = useEditorStore.getState();
      store.setStyleStatePreviewGroup("block-a", "decoration", "hover");
      store.clearStyleStatePreviewGroup("block-b", ANIMATION_PREVIEW_GROUP);
    });
    expect(blockA.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");

    act(() => {
      useEditorStore
        .getState()
        .clearStyleStatePreviewGroup("block-a", ANIMATION_PREVIEW_GROUP);
    });
    expect(blockA.getAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe("hover");

    act(() => {
      useEditorStore
        .getState()
        .clearStyleStatePreviewGroup("block-a", "decoration");
    });
    expect(blockA.hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE)).toBe(false);
  });

  it("never emits the marker on the read-only/public render path", async () => {
    useEditorStore
      .getState()
      .setStyleStatePreviewGroup("public-block", "decoration", "hover");

    const readOnlyConfig = withStyleStatePreview({
      render: ProbeRender,
    } as ComponentConfig<any>);
    const ReadOnlyRender = readOnlyConfig.render as React.FunctionComponent<any>;

    const hostEl = await mount(
      <ReadOnlyRender
        id="public-block"
        puck={{ ...PUCK, isEditing: false }}
      />,
    );

    expect(
      hostEl
        .querySelector("[data-probe-root]")!
        .hasAttribute(STYLE_PREVIEW_STATE_ATTRIBUTE),
    ).toBe(false);
  });
});
