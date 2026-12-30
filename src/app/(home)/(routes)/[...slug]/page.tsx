import type { Metadata } from "next";

import { ContentStatus } from "@/generated/prisma";

import {
  getPublishedPageBySlug,
  getPublishedPagesBuilding,
} from "@/modules/pages/server/queries";
import { PuckRender } from "@/puck/render-config";

import {
  getPaginatedPostsByFilters,
  getPublishedPostBySlug,
  getPublishedPostsBuilding,
} from "@/modules/blog/posts/server/queries";

import { buildPostDetailSources } from "@/modules/templates/lib/template-sources";
import { normalizePostBodyForAdBlocks } from "@/modules/templates/server/normalize-post-body";
import { renderTemplatePage } from "@/modules/templates/server/render-template";
import { resolveTemplate } from "@/modules/templates/server/resolve-template";
import { TemplatePostDetailJsonLd } from "@/modules/templates/server/template-structured-data";

import { getSettings } from "@/data/settings";

import {
  getPageMetadataBySlug,
  getPostMetadataBySlug,
} from "@/app/(home)/_components/seo/content-metadata";
import { getHeadMetadata } from "@/app/(home)/_components/seo/head-metadata";

import { PostSlugView } from "@/modules/blog/posts";
import { BlogView } from "@/modules/blog/ui/views/blog-view";

export const revalidate = 86400;

export const dynamicParams = true;

export async function generateStaticParams() {
  const posts = await getPublishedPostsBuilding();
  const pages = await getPublishedPagesBuilding();

  const postPaths = posts.map((post) => ({ slug: post.slug.split("/") }));
  const pagePaths = pages.map((page) => ({ slug: page.slug.split("/") }));

  return [{ slug: [`blog`] }, ...postPaths, ...pagePaths];
}

export async function generateMetadata(
  props: PageProps<"/[...slug]">,
): Promise<Metadata | null> {
  const params = await props.params;
  const slugPath = params.slug.join("/");

  const { siteUrl } = await getSettings();

  if (slugPath === "blog") {
    const metadata = await getHeadMetadata();

    const { posts } = await getPaginatedPostsByFilters({
      page: 1,
      where: {
        status: ContentStatus.PUBLISHED,
      },
    });

    const latest = posts[0];

    return {
      ...metadata,
      title: latest ? `News: ${latest.title}` : "News",
      description: latest
        ? `Ultime notizie sulla sceneggiatura cinematografica. ${latest.title}`
        : "Ultime notizie sulla sceneggiatura cinematografica.",
      alternates: {
        canonical: `${siteUrl}/${slugPath}/`,
      },
    };
  }

  const pageMetadata = await getPageMetadataBySlug(slugPath);
  if (pageMetadata) {
    return pageMetadata;
  }

  return await getPostMetadataBySlug(slugPath);
}

const Page = async (props: PageProps<"/[...slug]">) => {
  const params = await props.params;
  const slugPath = params.slug.join("/");

  if (slugPath === "blog") return <BlogView />;

  const page = await getPublishedPageBySlug(slugPath);
  if (page && page.puckData) {
    return <PuckRender initialData={page.puckData} />;
  }

  // The page-then-post catch-all dispatches the post detail just before the
  // hard-coded view; no matching template falls through to PostSlugView.
  const post = await getPublishedPostBySlug(slugPath);
  if (post) {
    const template = await resolveTemplate("POST_DETAIL", {
      postRootId: post.rootId,
    });
    if (template) {
      const templateBody = await normalizePostBodyForAdBlocks({
        postRootId: post.rootId,
        categoryRootIds: post.categories.map((entry) => entry.category.id),
        tagRootIds: post.tags.map((tag) => tag.id),
        body: post.tiptapBodyData,
      });

      return (
        <>
          <TemplatePostDetailJsonLd post={post} />
          {await renderTemplatePage({
            template,
            entitySources: buildPostDetailSources(post),
            body: templateBody,
            postCategories: post.categories,
            post: {
              tags: post.tags.map((tag) => ({
                title: tag.title,
                slug: tag.slug,
              })),
              categories: post.categories.map(({ category }) => ({
                title: category.title,
                slug: category.slug,
              })),
            },
          })}
        </>
      );
    }
  }

  return <PostSlugView slug={slugPath} post={post} />;
};

export default Page;
