import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type WidgetCategoryViewItem = {
  title: string;
  slug: string;
};

interface WidgetCategoryViewProps {
  label: string;
  categories: WidgetCategoryViewItem[];
}

/**
 * Pure markup of the sidebar category widget. Shared by the legacy server
 * widget and the template Widget sidebar block.
 */
export const WidgetCategoryView = ({
  label,
  categories,
}: WidgetCategoryViewProps) => {
  return (
    <div className="w-full bg-white px-6 py-8 shadow-md flex flex-col gap-y-2">
      <h3 className="mb-4 text-sm font-extrabold uppercase">{label}</h3>
      <div className="flex flex-col gap-y-2">
        {categories.map((category) => (
          <Link
            key={category.title}
            href={`/blog/${category.slug}`}
            className="flex text-gray-500 md:max-w-xl xl:items-center hover:text-primary"
          >
            <ChevronRight className="-ml-1 mr-1 xl:-mt-2" />
            <h5 className="upper mb-2 text-base leading-5 tracking-tight ">
              {category.title}
            </h5>
          </Link>
        ))}
      </div>
    </div>
  );
};
