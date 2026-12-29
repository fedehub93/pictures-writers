import "server-only";

import { getAdBlocks } from "@/data/ad-blocks";
import { normalizeContent } from "@/shared/components/tiptap-renderer/helpers/normalize-content";
import { countWordsFromTiptap } from "@/shared/components/tiptap-renderer/helpers/words-counter";

import type { TiptapContent } from "@/types";

/**
 * Run a post's TipTap body through the legacy ad-block selection (active
 * campaign and block, exclusions by post/category/tag) and placement/word-count
 * normalization, so a templated post detail and the canvas sample render the
 * same body the hard-coded PostTemplate renders. Product bodies never go
 * through this normalization.
 */
export async function normalizePostBodyForAdBlocks({
  postRootId,
  categoryRootIds,
  tagRootIds,
  body,
}: {
  postRootId: string;
  categoryRootIds: string[];
  tagRootIds: string[];
  body: TiptapContent | null;
}): Promise<TiptapContent | null> {
  const adBlocks = await getAdBlocks({
    postRootId,
    categoryRootIds,
    tagRootIds,
  });

  return normalizeContent(body, {
    adBlocks,
    totalWordCount:
      body && typeof body !== "string" ? countWordsFromTiptap(body) : 0,
  });
}
