import Image from "next/image";
import Link from "next/link";

export type WidgetPostViewItem = {
  rootId: string;
  slug: string;
  title: string;
  imageCover: { url: string; altText?: string | null } | null;
};

interface WidgetPostViewProps {
  label: string;
  posts: WidgetPostViewItem[];
}

/**
 * Pure markup of the sidebar post widget. Shared by the legacy server widget
 * (which queries the posts) and the template Widget sidebar block (which
 * receives a server snapshot for the canvas), so both render identical cards.
 */
export const WidgetPostView = ({ label, posts }: WidgetPostViewProps) => {
  return (
    <div className="w-full bg-white px-6 pt-8 pb-2 shadow-md flex flex-col gap-y-2">
      <h3 className="mb-4 text-sm font-extrabold uppercase">{label}</h3>

      <div className="flex flex-col">
        {posts.map((post) => {
          return (
            <Link
              key={post.title}
              href={`/${post.slug}`}
              className="flex items-center md:items-start text-gray-600  flex-col group gap-y-2 mb-4"
            >
              {post.imageCover ? (
                <div className="aspect-video relative w-full block">
                  <Image
                    src={post.imageCover.url}
                    alt={post.imageCover.altText || ""}
                    className="object-cover"
                    fill
                    sizes="(max-width:1280px) 90vw, 25vw"
                    quality={75}
                  />
                </div>
              ) : null}
              <h4 className="upper text-sm leading-4! tracking-tight text-heading  dark:text-whitepy-2 group-hover:text-primary-public ">
                {post.title}
              </h4>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
