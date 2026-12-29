"use client";
import "client-only";

import type { Field } from "@puckeditor/core";
import { MessageSquareQuoteIcon } from "lucide-react";

import {
  normalizeReviewsColumns,
  normalizeReviewsLimit,
  REVIEWS_MAX_COLUMNS,
  REVIEWS_MIN_COLUMNS,
} from "@/modules/reviews/lib/published-reviews";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { SwitchInput } from "@/puck/components/switch-input";
import { TextInput } from "@/puck/components/text-input";
import { withContentField } from "@/puck/utils/with-content-field";
import type { ContentFieldRenderProps } from "@/puck/utils/with-content-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import { REVIEWS_DEFAULT_CONTENT } from "./defaults";
import type { ReviewsContent } from "./types";

const COLUMN_OPTIONS = Array.from(
  { length: REVIEWS_MAX_COLUMNS - REVIEWS_MIN_COLUMNS + 1 },
  (_, index) => REVIEWS_MIN_COLUMNS + index,
);

/**
 * The Reviews section.
 *
 * The whole authored content of the block is its size, its grid, and the
 * evidence each card shows. Title, introduction and background are composed
 * with the other blocks, so they are deliberately absent here.
 */
export const ReviewsContentField: Field<ReviewsContent | undefined> =
  withContentField<ReviewsContent>({
    label: "Reviews",
    icon: <MessageSquareQuoteIcon className="size-4 text-muted-foreground" />,
    render: (props) => <ReviewsSection {...props} />,
  });

function ReviewsSection({
  value,
  update,
  reset,
}: ContentFieldRenderProps<ReviewsContent>) {
  return (
    <div className="grid grid-cols-1 gap-y-4 p-1">
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="limit"
          label="Reviews to show"
          isModified={
            value.limit !== undefined &&
            value.limit !== REVIEWS_DEFAULT_CONTENT.limit
          }
          onReset={() => reset("limit")}
        />
        <TextInput
          name="limit"
          dynamic={false}
          value={String(value.limit ?? REVIEWS_DEFAULT_CONTENT.limit)}
          placeholder={String(REVIEWS_DEFAULT_CONTENT.limit)}
          onChange={(next) =>
            update(
              "limit",
              next.trim() === "" ? undefined : normalizeReviewsLimit(next),
            )
          }
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="columns"
          label="Columns"
          isModified={
            value.columns !== undefined &&
            value.columns !== REVIEWS_DEFAULT_CONTENT.columns
          }
          onReset={() => reset("columns")}
        />
        <Select
          value={String(value.columns ?? REVIEWS_DEFAULT_CONTENT.columns)}
          onValueChange={(next) =>
            update("columns", normalizeReviewsColumns(next))
          }
        >
          <PanelSelectTrigger id="columns" className="w-full">
            <SelectValue
              placeholder={String(REVIEWS_DEFAULT_CONTENT.columns)}
            />
          </PanelSelectTrigger>
          <SelectContent>
            {COLUMN_OPTIONS.map((columns) => (
              <SelectItem key={columns} value={String(columns)}>
                {columns}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(
        [
          ["showStars", "Show stars"],
          ["showDate", "Show date"],
          ["showVerifiedPurchase", "Show verified purchase"],
        ] as const
      ).map(([key, label]) => (
        <div key={key} className="flex flex-col gap-y-1">
          <PropHeader
            name={key}
            label={label}
            isModified={
              value[key] !== undefined &&
              value[key] !== REVIEWS_DEFAULT_CONTENT[key]
            }
            onReset={() => reset(key)}
          />
          <SwitchInput
            name={key}
            label={label}
            checked={value[key] ?? REVIEWS_DEFAULT_CONTENT[key]}
            onChange={(checked) => update(key, checked)}
          />
        </div>
      ))}
    </div>
  );
}
