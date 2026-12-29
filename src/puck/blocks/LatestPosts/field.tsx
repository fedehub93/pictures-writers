"use client";
import "client-only";

import type { Field } from "@puckeditor/core";
import { NewspaperIcon } from "lucide-react";

import { normalizeLatestPostsLimit } from "@/modules/blog/posts/lib/latest-posts";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { SwitchInput } from "@/puck/components/switch-input";
import { TextInput } from "@/puck/components/text-input";
import { readCollectionPreview } from "@/puck/collection-preview";
import { usePuckMetadata } from "@/puck/metadata-context";
import { readTemplateCategoryContext } from "@/puck/template/metadata";
import { withContentField } from "@/puck/utils/with-content-field";
import type { ContentFieldRenderProps } from "@/puck/utils/with-content-field";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import {
  LATEST_POSTS_COLLECTION,
  LATEST_POSTS_DEFAULT_CONTENT,
} from "./defaults";
import type {
  LatestPostsContent,
  LatestPostsPreviewOptions,
} from "./types";

const ALL_CATEGORIES = "all";

/**
 * The LatestPosts section.
 *
 * Limit, category filter and card toggles are the whole authored content of
 * the block, so they share one accordion like the other collection-style
 * blocks. The category list arrives with the builder's server snapshot; this
 * control does not query on its own.
 */
export const LatestPostsContentField: Field<LatestPostsContent | undefined> =
  withContentField<LatestPostsContent>({
    label: "Posts",
    icon: <NewspaperIcon className="size-4 text-muted-foreground" />,
    render: (props) => <LatestPostsSection {...props} />,
  });

function LatestPostsSection({
  value,
  update,
  reset,
}: ContentFieldRenderProps<LatestPostsContent>) {
  const metadata = usePuckMetadata();
  const preview = readCollectionPreview<
    unknown,
    LatestPostsPreviewOptions
  >(metadata, LATEST_POSTS_COLLECTION);
  const categories = preview.options?.categories ?? [];
  const archiveCategory = readTemplateCategoryContext(metadata);
  const archiveFeedsPosts = archiveCategory?.kind === "post";

  return (
    <div className="grid grid-cols-1 gap-y-4 p-1">
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="limit"
          label="Posts to show"
          isModified={
            value.limit !== undefined &&
            value.limit !== LATEST_POSTS_DEFAULT_CONTENT.limit
          }
          onReset={() => reset("limit")}
        />
        <TextInput
          name="limit"
          dynamic={false}
          value={String(value.limit ?? LATEST_POSTS_DEFAULT_CONTENT.limit)}
          placeholder={String(LATEST_POSTS_DEFAULT_CONTENT.limit)}
          onChange={(next) => {
            const parsed = Number.parseInt(next, 10);

            update(
              "limit",
              Number.isFinite(parsed)
                ? normalizeLatestPostsLimit(parsed)
                : undefined,
            );
          }}
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="categorySlug"
          label="Category"
          isModified={value.categorySlug !== undefined && !archiveCategory}
          onReset={() => reset("categorySlug")}
        />
        {archiveCategory ? (
          <Alert>
            <AlertDescription>
              {archiveFeedsPosts
                ? `Listing driven by the page category: ${archiveCategory.title}.`
                : `Not shown on this archive: the page category "${archiveCategory.title}" does not feed post listings.`}
            </AlertDescription>
          </Alert>
        ) : (
          <Select
            value={value.categorySlug ?? ALL_CATEGORIES}
            onValueChange={(next) =>
              update(
                "categorySlug",
                next === ALL_CATEGORIES ? undefined : next,
              )
            }
          >
            <PanelSelectTrigger id="categorySlug" className="w-full">
              <SelectValue placeholder="All categories" />
            </PanelSelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>All categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.slug}>
                  {category.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {(
        [
          ["showImage", "Show image"],
          ["showDate", "Show date"],
          ["showAuthors", "Show authors"],
          ["showCategories", "Show categories"],
        ] as const
      ).map(([key, label]) => (
        <div key={key} className="flex flex-col gap-y-1">
          <PropHeader
            name={key}
            label={label}
            isModified={
              value[key] !== undefined &&
              value[key] !== LATEST_POSTS_DEFAULT_CONTENT[key]
            }
            onReset={() => reset(key)}
          />
          <SwitchInput
            name={key}
            label={label}
            checked={value[key] ?? LATEST_POSTS_DEFAULT_CONTENT[key]}
            onChange={(checked) => update(key, checked)}
          />
        </div>
      ))}
    </div>
  );
}
