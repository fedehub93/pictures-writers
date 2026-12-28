import { WidgetSection } from "@/generated/prisma";

import { db } from "@/lib/db";
import { getSettings } from "@/data/settings";

import {
  isWidgetAuthorMetadata,
  isWidgetNewsletterMetadata,
  isWidgetTagMetadata,
} from "@/type-guards";

import WidgetNewsletter from "@/shared/components/widget/newsletter";
import WidgetTags from "@/shared/components/widget/tags";
import WidgetAuthors from "@/shared/components/widget/authors";

interface PostBottomProps {
  postId: string;
  tags: { title: string; slug: string }[];
}

export const PostBottom = async ({
  postId,
  tags,
}: PostBottomProps) => {
  const widgets = await db.widget.findMany({
    where: {
      section: WidgetSection.POST_BOTTOM,
      isEnabled: true,
    },
    orderBy: { sort: "asc" },
  });

  const postAuthors = await db.postAuthor.findMany({
    where: {
      postId,
    },
    select: {
      user: true,
    },
    orderBy: {
      sort: "asc",
    },
  });

  const authors = postAuthors.map((v) => v.user);
  const { contactEmail, siteName } = await getSettings();

  return (
    <div className="flex flex-col gap-y-8">
      {widgets.map((w) => {
        if (!w.metadata) {
          return null;
        }
        if (isWidgetAuthorMetadata(w.metadata)) {
          return <WidgetAuthors key={w.name} authors={authors} />;
        }
        if (isWidgetNewsletterMetadata(w.metadata)) {
          return (
            <WidgetNewsletter
              key={w.name}
              label={w.metadata.label}
              contactEmail={contactEmail}
              siteName={siteName}
            />
          );
        }
        if (isWidgetTagMetadata(w.metadata)) {
          return (
            <WidgetTags key={w.name} label={w.metadata.label} tags={tags} />
          );
        }
      })}
    </div>
  );
};
