import * as z from "zod";
import type { Data } from "@puckeditor/core";

import { TEMPLATE_PAGE_TYPES } from "./registry";

export const templatePageTypeSchema = z.enum(TEMPLATE_PAGE_TYPES);

export type TemplatePageTypeInput = z.infer<typeof templatePageTypeSchema>;

export const templateCreateSchema = z.object({
  pageType: templatePageTypeSchema,
  name: z
    .string()
    .min(1, { error: "Il nome è obbligatorio" })
    .max(200, { error: "Il nome non può superare 200 caratteri" }),
});

export type TemplateCreateValues = z.infer<typeof templateCreateSchema>;

export const templateUpdateSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
  rootId: z.string().min(1, { error: "Root Id is required" }),
  // Templates compose from the template palette; the document is not limited
  // to the page component map. Forms are dehydrated server-side before save.
  puckData: z.custom<Data>().nullable().optional(),
});

export type TemplateUpdateValues = z.infer<typeof templateUpdateSchema>;

export const templatePublishSchema = z.object({
  id: z.string().min(1, { error: "Id is required" }),
  rootId: z.string().min(1, { error: "Root Id is required" }),
});

export type TemplatePublishValues = z.infer<typeof templatePublishSchema>;

export const templateUnpublishSchema = z.object({
  rootId: z.string().min(1, { error: "Root Id is required" }),
});

export type TemplateUnpublishValues = z.infer<typeof templateUnpublishSchema>;

export const templateDeleteSchema = z.object({
  rootId: z.string().min(1, { error: "Root Id is required" }),
});

export type TemplateDeleteValues = z.infer<typeof templateDeleteSchema>;

export const templateAssignDefaultSchema = z.object({
  pageType: templatePageTypeSchema,
  // `null` clears the rule: the page type falls back to the hard-coded view.
  templateRootId: z.string().min(1).nullable(),
});

export type TemplateAssignDefaultValues = z.infer<
  typeof templateAssignDefaultSchema
>;

export const templateAssignCategorySchema = z.object({
  pageType: templatePageTypeSchema,
  categoryId: z.string().min(1, { error: "CategoryId is required" }),
  // `null` clears the override: the category falls back to the type default.
  templateRootId: z.string().min(1).nullable(),
});

export type TemplateAssignCategoryValues = z.infer<
  typeof templateAssignCategorySchema
>;
