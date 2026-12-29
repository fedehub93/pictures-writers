import type { Metadata } from "@puckeditor/core";

/**
 * Server snapshot of a dynamic collection, passed into the builder through
 * Puck metadata.
 *
 * The public render still queries the collection on the server; the editor is
 * the only consumer of this snapshot, so opening the builder never adds a
 * browser fetch or a second public data API. The shape is shared by every
 * previewable block (`LatestPosts`, `Products`, `Reviews`, `WidgetSidebar`) so
 * the block editor only has to name its collection.
 */
export type CollectionPreview<TItem, TOptions = unknown> = {
  items: TItem[];
  /** Authoring options derived from the same server read (e.g. categories). */
  options?: TOptions;
};

export type CollectionsPreviewMetadata = Metadata & {
  collections?: Record<string, CollectionPreview<unknown, unknown>>;
};

/**
 * Read one collection preview out of the metadata bag.
 *
 * Metadata is untyped, so a malformed payload degrades to an empty collection
 * instead of throwing inside the canvas. The block's own types still describe
 * what a well-formed snapshot contains.
 */
export function readCollectionPreview<TItem, TOptions = unknown>(
  metadata: Metadata | undefined,
  collection: string,
): CollectionPreview<TItem, TOptions> {
  const bag = metadata?.collections;

  if (!bag || typeof bag !== "object") {
    return { items: [] };
  }

  const preview = (bag as Record<string, unknown>)[collection];

  if (!preview || typeof preview !== "object") {
    return { items: [] };
  }

  const { items, options } = preview as {
    items?: unknown;
    options?: unknown;
  };

  return {
    items: Array.isArray(items) ? (items as TItem[]) : [],
    ...(options && typeof options === "object"
      ? { options: options as TOptions }
      : {}),
  };
}
