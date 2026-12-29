import { PERMISSIONS } from "@/shared/lib/permissions";

import { createTRPCRouter, permissionProcedure, protectedProcedure } from "@/trpc/init";

import {
  templateAssignCategorySchema,
  templateAssignDefaultSchema,
  templateCreateSchema,
  templateDeleteSchema,
  templatePublishSchema,
  templateUnpublishSchema,
  templateUpdateSchema,
} from "../schemas";

import { assignCategoryTemplate, assignDefaultTemplate } from "./assign-template";
import { createTemplate } from "./create-template";
import { deleteTemplateRoot } from "./delete-template";
import { toPageTemplateTrpcError } from "./errors";
import {
  publishTemplateVersion,
  unpublishTemplate,
} from "./publish-template";
import { saveTemplateVersion } from "./save-template";

export const pageTemplatesRouter = createTRPCRouter({
  /**
   * Create a template root plus its first draft. The name is display-only:
   * identity is the id, because many templates can serve one page type.
   */
  create: protectedProcedure
    .input(templateCreateSchema)
    .mutation(({ input, ctx }) =>
      createTemplate({ ...input, userId: ctx.auth.id }),
    ),

  /**
   * Save an edit to the current revision. Drafts stay private: no
   * revalidation happens here, the public render reads the live version.
   */
  update: protectedProcedure
    .input(templateUpdateSchema)
    .mutation(async ({ input }) => {
      try {
        return await saveTemplateVersion(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          notFoundMessage: "Il template richiesto non esiste.",
        });
      }
    }),

  /**
   * Promote a version to live. Changes what visitors see on an entire page
   * type, so the procedure requires `page_templates.publish` through the
   * path-derived mapping (`publish` → publish).
   */
  publish: protectedProcedure
    .input(templatePublishSchema)
    .mutation(async ({ input }) => {
      try {
        return await publishTemplateVersion(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          internalMessage: "Errore durante la pubblicazione del template.",
        });
      }
    }),

  /**
   * Take the template off the public site: the pages it served fall back to
   * the previous rendering.
   */
  unpublish: protectedProcedure
    .input(templateUnpublishSchema)
    .mutation(async ({ input }) => {
      try {
        return await unpublishTemplate(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          notFoundMessage: "Il template richiesto non esiste.",
          internalMessage: "Errore durante la disattivazione del template.",
        });
      }
    }),

  /**
   * Delete a template root; its versions and assignment rules cascade.
   */
  delete: protectedProcedure
    .input(templateDeleteSchema)
    .mutation(async ({ input }) => {
      try {
        return await deleteTemplateRoot(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          notFoundMessage: "Il template richiesto non esiste.",
          internalMessage: "Errore durante l'eliminazione del template.",
        });
      }
    }),

  /**
   * Assignment mutations change what visitors see immediately, so they require
   * `page_templates.publish` explicitly: path-derived mapping would send them
   * to `update` or `delete` (the `pages.assignHome` precedent).
   */
  assignDefault: permissionProcedure(PERMISSIONS.PAGE_TEMPLATES_PUBLISH)
    .input(templateAssignDefaultSchema)
    .mutation(async ({ input }) => {
      try {
        return await assignDefaultTemplate(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          notFoundMessage: "Il template richiesto non esiste.",
          internalMessage: "Errore durante l'assegnazione del template.",
        });
      }
    }),

  assignCategory: permissionProcedure(PERMISSIONS.PAGE_TEMPLATES_PUBLISH)
    .input(templateAssignCategorySchema)
    .mutation(async ({ input }) => {
      try {
        return await assignCategoryTemplate(input);
      } catch (error) {
        throw toPageTemplateTrpcError(error, {
          notFoundMessage: "Il template richiesto non esiste.",
          internalMessage: "Errore durante l'assegnazione del template.",
        });
      }
    }),
});
