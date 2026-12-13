import type { JSX } from "react";

import { formatDistance } from "date-fns";
import { it } from "date-fns/locale";

import {
  getAuthorsString,
  type PostAuthorName,
} from "@/modules/blog/posts/lib/authors";

import { getCategoriesString } from "@/modules/blog/categories/utils/get-categories-string";

interface PostInfoProps {
  categories: { title: string; slug: string }[];
  authors: PostAuthorName[];
  publishedAt: Date;
  /** Prefix shown before the relative date. */
  dateLabel?: "Aggiornato" | "Pubblicato";
  showDate?: boolean;
  showAuthors?: boolean;
  showCategories?: boolean;
}

/**
 * The byline block shared by the post template and the post cards.
 *
 * Every segment is optional because a collection block can hide the date,
 * authors or categories independently. With all three visible the output is
 * the same line the blog has always rendered.
 */
export const PostInfo = ({
  categories,
  authors,
  publishedAt,
  dateLabel = "Aggiornato",
  showDate = true,
  showAuthors = true,
  showCategories = true,
}: PostInfoProps): JSX.Element | null => {
  const parts: string[] = [];

  if (showAuthors) {
    parts.push(`By ${getAuthorsString(authors)}`);
  }

  if (showDate) {
    parts.push(
      `${dateLabel} ${formatDistance(publishedAt, new Date(), {
        addSuffix: true,
        locale: it,
      })}`,
    );
  }

  if (showCategories) {
    const categoriesString = getCategoriesString(categories);
    if (categoriesString) parts.push(categoriesString);
  }

  if (parts.length === 0) return null;

  return (
    <div className="mb-4 border-b border-b-gray-300 pb-2 text-xs text-gray-500">
      {parts.join(" / ")}
    </div>
  );
};
