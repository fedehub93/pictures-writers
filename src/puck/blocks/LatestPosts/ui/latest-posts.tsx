import type { BlockDragRef } from "@/puck/types";
import { cn } from "@/shared/lib/utils";

import { PostCard } from "@/modules/blog/posts/ui/public/components/post-card";
import type { LatestPost } from "@/modules/blog/posts/lib/latest-posts";

/** The block's base collection surface, before any authored Layout value. */
const LATEST_POSTS_BASE_STYLE: Record<string, string> = {
  "--disp-d": "grid",
  "--gtc-d": "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
  "--cgap-d": "2rem",
  "--rgap-d": "2rem",
};

export type LatestPostsUiProps = {
  posts: LatestPost[];
  show: {
    image: boolean;
    date: boolean;
    authors: boolean;
    categories: boolean;
  };
  styleVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: an empty collection stays selectable in the canvas. */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
};

/**
 * The collection surface: a responsive card grid that carries the block's
 * Layout, Size, Spacing, Typography, Decoration and CSS ID.
 *
 * The base grid lives in style variables rather than a Tailwind class because
 * `.puck-layout` reads `--disp-*`/`--gtc-*`; an authored Layout value overrides
 * the base without the field being pre-filled with values the author never set.
 */
export const LatestPostsUi = ({
  posts,
  show,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  editing,
  dragRef,
}: LatestPostsUiProps) => {
  // An empty collection has no public output: no card, no apology copy and no
  // empty grid that would reserve space. The canvas keeps a selectable marker
  // so the author can still style and configure the block before writing.
  if (posts.length === 0 && !editing) return null;

  return (
    <div
      id={cssId}
      ref={dragRef}
      className={cn(
        "puck-layout puck-dim puck-typo puck-deco puck-block-root",
        layoutClassName,
        animationClassName,
      )}
      style={{ ...LATEST_POSTS_BASE_STYLE, ...styleVars }}
    >
      {posts.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          No published posts yet.
        </p>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            title={post.title}
            description={post.description ?? ""}
            slug={post.slug}
            categories={post.categories}
            imageCoverUrl={post.imageCoverUrl}
            imageCoverAlt={post.imageCoverAlt}
            imageCoverBlurDataURL={post.imageCoverBlurDataURL}
            authors={post.authors}
            updatedAt={new Date(post.publishedAt)}
            dateLabel="Pubblicato"
            showImage={show.image}
            showDate={show.date}
            showAuthors={show.authors}
            showCategories={show.categories}
          />
        ))
      )}
    </div>
  );
};
