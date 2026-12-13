"use client";

import { ResponsiveDialog } from "@/shared/components/responsive-dialog";
import { Button } from "@/shared/ui/button";

import { Review } from "./review";

/** The review shape the dialog needs, independent of where the row came from. */
export type ReviewDialogReview = {
  reviewerName: string | null;
  role: string | null;
  rating: number;
  comment: string | null;
  date: Date;
  verifiedPurchase: boolean;
};

export type ReviewDialogProps = {
  review: ReviewDialogReview;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Which evidence the full review shows. Defaults to the legacy testimonials
   * dialog: stars, date and the verified badge wherever the data has them.
   */
  show?: {
    stars?: boolean;
    date?: boolean;
    verifiedPurchase?: boolean;
  };
};

/**
 * The full review, opened from a truncated card.
 *
 * One dialog for the legacy testimonials section, the product reviews carousel
 * and the `Reviews` collection block, so the three surfaces cannot drift on the
 * title, the close action or the evidence shown.
 */
export const ReviewDialog = ({
  review,
  open,
  onOpenChange,
  show,
}: ReviewDialogProps) => (
  <ResponsiveDialog
    open={open}
    onOpenChange={onOpenChange}
    title="Recensione"
    description=""
  >
    <Review
      name={review.reviewerName ?? ""}
      role={review.role ?? ""}
      rating={review.rating ?? 0}
      comment={review.comment ?? ""}
      date={review.date}
      verifiedPurchase={review.verifiedPurchase}
      showStars={show?.stars ?? true}
      showDate={show?.date ?? true}
      showVerifiedPurchase={show?.verifiedPurchase ?? true}
      ActionButton={
        <Button
          variant="ghost"
          className="text-primary h-auto p-0 hover:bg-transparent self-end"
          onClick={() => onOpenChange(false)}
        >
          Chiudi
        </Button>
      }
    />
  </ResponsiveDialog>
);
