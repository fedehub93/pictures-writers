import { Category, ProductCategory, Tag } from "@/generated/prisma";
import { getSettings } from "@/data/settings";
import { openGraphLocale } from "@/shared/lib/site-identity";
import { db } from "./db";

const updateSeoRootId = async (seoId: string, rootId: string) => {
  const updatedPostSeo = await db.seo.update({
    where: { id: seoId },
    data: {
      rootId,
    },
  });

  return updatedPostSeo;
};

export const createCategorySeo = async (category: Category) => {
  const { locale } = await getSettings();

  const categorySeo = await db.seo.create({
    data: {
      title: category.title,
      version: 1,
      description: category.description,
      ogTwitterTitle: category.title,
      ogTwitterDescription: category.description,
      ogTwitterType: "card",
      ogTwitterLocale: openGraphLocale(locale),
      categories: {
        connect: { id: category.id },
      },
    },
  });

  if (!categorySeo) {
    return null;
  }

  const updatedCategorySeo = await updateSeoRootId(
    categorySeo.id,
    categorySeo.id,
  );
  return updatedCategorySeo;
};

export const createTagSeo = async (tag: Tag) => {
  const { locale } = await getSettings();

  const tagSeo = await db.seo.create({
    data: {
      title: tag.title,
      version: 1,
      description: tag.description,
      ogTwitterTitle: tag.title,
      ogTwitterDescription: tag.description,
      ogTwitterType: "card",
      ogTwitterLocale: openGraphLocale(locale),
      tags: {
        connect: { id: tag.id },
      },
    },
  });

  if (!tagSeo) {
    return null;
  }

  const updatedTagSeo = await updateSeoRootId(tagSeo.id, tagSeo.id);
  return updatedTagSeo;
};

export const createProductCategorySeo = async (category: ProductCategory) => {
  const { locale } = await getSettings();

  const categorySeo = await db.seo.create({
    data: {
      title: category.title,
      version: 1,
      description: category.description,
      ogTwitterTitle: category.title,
      ogTwitterDescription: category.description,
      ogTwitterType: "card",
      ogTwitterLocale: openGraphLocale(locale),
      productCategories: {
        connect: { id: category.id },
      },
    },
  });

  if (!categorySeo) {
    return null;
  }

  const updatedCategorySeo = await updateSeoRootId(
    categorySeo.id,
    categorySeo.id,
  );
  return updatedCategorySeo;
};
