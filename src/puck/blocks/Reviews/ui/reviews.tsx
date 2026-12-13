"use client";
import "client-only";

import { useState } from "react";

import type { PublishedReview } from "@/modules/reviews/lib/published-reviews";

import { Button } from "@/shared/ui/button";
import { ResponsiveDialog } from "@/shared/components/responsive-dialog";

import { Review } from "@/modules/reviews/ui/public/review";

import type { BlockDragRef } from "@/puck/types";
import { cn } from "@/shared/lib/utils";

/** The block's base collection surface, before any authored Layout value. */
function buildBaseStyle(columns: number): Record<string, string> {
  const tabletColumns = Math.min(columns, 2);

  return {
    "--disp-d": "grid",
    "--gtc-d": `repeat(${columns}, minmax(0, 1fr))`,
    "--gtc-t": `repeat(${tabletColumns}, minmax(0, 1fr))`,
    "--gtc-m": "1fr",
    "--cgap-d": "2rem",
    "--rgap-d": "2rem",
  };
}

export type ReviewsUiProps = {
  reviews: PublishedReview[];
  show: {
    stars: boolean;
    date: boolean;
    verifiedPurchase: boolean;
  };
  columns: number;
  styleVars: Record<string, string>;
  layoutClassName?: string;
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
 * The cards and the read-more dialog are the same primitives the legacy
 * testimonials section used, so a review reads the same wherever it appears.
 * The base grid lives in style variables rather than a Tailwind class because
 * `.puck-layout` reads `--disp-*`/`--gtc-*`; an authored Layout value overrides
 * the base without the field being pre-filled with values the author never set.
 */
export const ReviewsUi = ({
  reviews,
  show,
  columns,
  styleVars,
  layoutClassName,
  cssId,
  editing,
  dragRef,
}: ReviewsUiProps) => {
  const [openReviewId, setOpenReviewId] = useState<string | null>(null);
  const openReview = reviews.find((review) => review.id === openReviewId);

  // An empty collection has no public output: no card, no apology copy and no
  // empty grid that would reserve space. The canvas keeps a selectable marker
  // so the author can still style and configure the block before writing.
  if (reviews.length === 0 && !editing) return null;

  return (
    <>
      {openReview && (
        <ResponsiveDialog
          open={Boolean(openReviewId)}
          onOpenChange={(open) => {
            if (!open) setOpenReviewId(null);
          }}
          title="Recensione"
          description=""
        >
          <Review
            name={openReview.reviewerName ?? ""}
            role={openReview.role ?? ""}
            rating={openReview.rating ?? 0}
            comment={openReview.comment ?? ""}
            date={openReview.date}
            verifiedPurchase={openReview.verifiedPurchase}
            showStars={show.stars}
            showDate={show.date}
            showVerifiedPurchase={show.verifiedPurchase}
            ActionButton={
              <Button
                variant="ghost"
                className="text-primary h-auto p-0 hover:bg-transparent self-end"
                onClick={() => setOpenReviewId(null)}
              >
                Chiudi
              </Button>
            }
          />
        </ResponsiveDialog>
      )}

      <div
        id={cssId}
        ref={dragRef}
        className={cn(
          "puck-layout puck-dim puck-typo puck-deco puck-block-root",
          layoutClassName,
        )}
        style={{ ...buildBaseStyle(columns), ...styleVars }}
      >
        {reviews.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
            No published reviews yet.
          </p>
        ) : (
          reviews.map((review) => (
            <div
              key={review.id}
              className="bg-card p-8 rounded-2xl shadow-sm border relative overflow-hidden group hover:border-primary/50 transition-all"
            >
              <Review
                name={review.reviewerName ?? ""}
                role={review.role ?? ""}
                rating={review.rating}
                comment={review.comment ?? ""}
                date={review.date}
                verifiedPurchase={review.verifiedPurchase}
                truncate
                showStars={show.stars}
                showDate={show.date}
                showVerifiedPurchase={show.verifiedPurchase}
                ActionButton={
                  <Button
                    variant="ghost"
                    className="text-primary h-auto p-0 hover:bg-transparent self-end"
                    onClick={() => setOpenReviewId(review.id)}
                  >
                    Leggi tutto
                  </Button>
                }
              />
            </div>
          ))
        )}
      </div>
    </>
  );
};
