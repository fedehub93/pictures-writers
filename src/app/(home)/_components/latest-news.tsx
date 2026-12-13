import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDistance } from "date-fns";
import { it } from "date-fns/locale";

import { getAuthorsString } from "@/modules/blog/posts/lib/authors";
import { db } from "@/lib/db";
import {
  mediaPresentationSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { hasMediaDeliveryManifest } from "@/modules/media/lib/manifest";

export const LatestNews = async () => {
  const latestRoots = await db.postRoot.findMany({
    where: {
      liveVersion: { isNot: null },
    },
    select: {
      id: true,
      slug: true,
      firstPublishedAt: true,
      liveVersion: {
        select: {
          id: true,
          title: true,
          description: true,
          imageCover: { select: mediaPresentationSelect },
          authors: {
            select: {
              user: true,
              sort: true,
            },
            orderBy: {
              sort: "asc",
            },
          },
        },
      },
    },
    take: 3,
    orderBy: {
      firstPublishedAt: "desc",
    },
  });

  const latestNews = latestRoots
    .filter((root) => Boolean(root.liveVersion))
    .map((root) => ({
      ...root.liveVersion!,
      imageCover: root.liveVersion!.imageCover
        ? withMediaUrl(root.liveVersion!.imageCover)
        : null,
      rootId: root.id,
      slug: root.slug,
      firstPublishedAt: root.firstPublishedAt,
    }));

  return (
    <section className="bg-primary-foreground border-y-accent border-y px-4 py-20 lg:px-6">
      <div className="mx-auto max-w-lg md:max-w-(--breakpoint-md) lg:max-w-6xl">
        <h2 className="mb-4 text-center text-3xl font-bold">Ultimi articoli</h2>
        <p className="mx-auto mb-12 max-w-lg text-center">
          Resta aggiornato con i nostri articoli più recenti per alimentare la
          tua passione e migliorare continuamente le tue abilità di
          sceneggiatore.
        </p>
        <div className="mx-auto grid grid-cols-1 gap-8 lg:grid-cols-3">
          {latestNews.map((post) => {
            const authorsString = getAuthorsString(
              post.authors.map((v) => v.user),
            );
            return (
              <div key={post.title}>
                {post.imageCover ? (
                  <div
                    key={post.title}
                    className="relative aspect-video overflow-clip mb-4 rounded-md"
                  >
                    <Link
                      href={`/${post.slug}`}
                      className="w-full h-full inset-0 absolute z-10"
                    />
                    <Image
                      alt={post.imageCover.altText || ""}
                      src={post.imageCover.url}
                      fill
                      className="object-cover"
                      sizes="(max-width: 1023px) 75vw, 20vw"
                      unoptimized={!hasMediaDeliveryManifest(
                        post.imageCover.url,
                      )}
                    />
                  </div>
                ) : null}
                <div className="text-sm mb-2 text-muted-foreground">
                  {post.firstPublishedAt ? (
                    <>
                      <span>
                        Pubblicato&nbsp;
                        {formatDistance(post.firstPublishedAt, new Date(), {
                          addSuffix: true,
                          locale: it,
                        })}
                      </span>
                      &nbsp;-&nbsp;
                    </>
                  ) : null}
                  <span className="text-sm">{authorsString}</span>
                </div>
                <h3 className="mb-2 text-lg font-bold leading-5 text-heading">
                  {post.title}
                </h3>
                <p className="mb-4 leading-6 ">{post.description}</p>
                <Link
                  href={`/${post.slug}`}
                  className="font-medium text-primary-public flex items-center gap-x-2 transition-colors hover:text-primary"
                >
                  Scopri di più <ChevronRight className="size-5" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
