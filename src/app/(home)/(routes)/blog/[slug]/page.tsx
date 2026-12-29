import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ContentStatus } from "@/generated/prisma";

import {
  getPaginatedPostsByFilters,
  getPostsByFilters,
} from "@/modules/blog/posts/server/queries";
import {
  getPublishedCategoriesBuilding,
  getPublishedCategoryBySlug,
} from "@/modules/blog/categories/server/queries";
import { getPublishedTagsBuilding } from "@/modules/blog/tags/server/queries";

import { buildPostCategoryArchiveSources } from "@/modules/templates/lib/template-sources";
import { renderTemplatePage } from "@/modules/templates/server/render-template";
import { resolveTemplate } from "@/modules/templates/server/resolve-template";
import { TemplatePostCategoryArchiveJsonLd } from "@/modules/templates/server/template-structured-data";

import { PostList } from "@/modules/blog/posts/ui/public/components/post-list";

import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import {
  getCategoryMetadataBySlug,
  getTagMetdataBySlug,
} from "@/app/(home)/_components/seo/content-metadata";
import { getHeadMetadata } from "@/app/(home)/_components/seo/head-metadata";
import { BlogCategoriesTags } from "@/modules/blog/ui/views/blog-categories-tags";

export const revalidate = 86400;

export const dynamicParams = true;

export async function generateStaticParams() {
  const totalPosts = await db.postRoot.count({
    where: { liveVersion: { isNot: null } },
  });
  const pages = Math.ceil(totalPosts / 10);

  const blogs = Array.from({ length: Math.max(pages - 1, 0) }, (_, index) => ({
    slug: String(index + 2),
  }));

  const categories = await getPublishedCategoriesBuilding();
  const tags = await getPublishedTagsBuilding();
  return [
    ...blogs,
    ...categories.map((category) => ({ slug: category.slug })),
    ...tags.map((tag) => ({ slug: tag.slug })),
  ];
}

export async function generateMetadata(
  props: PageProps<"/blog/[slug]">,
): Promise<Metadata | null> {
  const params = await props.params;
  const { slug } = params;

  const { siteUrl } = await getSettings();

  const categoryMetadata = await getCategoryMetadataBySlug(slug);
  if (categoryMetadata) {
    return categoryMetadata;
  }

  const tagMetadata = await getTagMetdataBySlug(slug);

  if (tagMetadata) {
    return tagMetadata;
  }

  const slugPage = typeof slug === "string" ? Number.parseInt(slug) : 1;

  const metadata = await getHeadMetadata();

  if (!isNaN(slugPage) && isFinite(slugPage) && slugPage > 0) {
    const { posts } = await getPaginatedPostsByFilters({
      page: slugPage,
      where: {
        status: ContentStatus.PUBLISHED,
      },
    });

    if (posts.length > 0) {
      return {
        ...metadata,
        title: `News: ${posts[0].title}`,
        description: `Ultime notizie sulla sceneggiatura cinematografica. ${posts[0].title}`,
        alternates: {
          canonical: `${siteUrl}/blog/${slug}/`,
        },
      };
    }
  }

  return metadata;
}

const Page = async (props: PageProps<"/blog/[slug]">) => {
  const { slug } = await props.params;

  // Numeric slugs are the paginated blog index, never a category: mirror the
  // hard-coded view's precedence before dispatching the category archive.
  const slugPage = Number.parseInt(slug);
  const isPaginatedIndex =
    !Number.isNaN(slugPage) && Number.isFinite(slugPage) && slugPage > 0;

  if (!isPaginatedIndex) {
    const category = await getPublishedCategoryBySlug(slug);
    if (category) {
      const template = await resolveTemplate("POST_CATEGORY_ARCHIVE", {
        postCategoryId: category.id,
      });
      if (template) {
        const { posts } = await getPostsByFilters({
          where: {
            status: ContentStatus.PUBLISHED,
            categories: {
              some: {
                category: {
                  id: { equals: category.id },
                },
              },
            },
          },
        });

        if (posts.length === 0) {
          return redirect("/blog");
        }

        return (
          <>
            <TemplatePostCategoryArchiveJsonLd posts={posts} />
            {await renderTemplatePage({
              template,
              entitySources: buildPostCategoryArchiveSources(category),
              category: {
                kind: "post",
                slug: category.slug,
                title: category.title,
              },
            })}
          </>
        );
      }
    }
  }

  return <BlogCategoriesTags slug={slug} />;
};

export default Page;
