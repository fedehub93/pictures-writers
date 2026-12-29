"use client";

import "client-only";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";

import type { TemplateEditorVersion } from "../types";

interface UseTemplatePublishingOptions {
  onPublished?: (
    version: TemplateEditorVersion,
  ) => void | Promise<void>;
  onUnpublished?: () => void | Promise<void>;
}

/**
 * Publish/unpublish mutations shared by the editor header. The caller supplies
 * its own post-success behaviour (update local state and refresh the
 * server-rendered list).
 */
export function useTemplatePublishing({
  onPublished,
  onUnpublished,
}: UseTemplatePublishingOptions = {}) {
  const trpc = useTRPC();

  const publish = useMutation(
    trpc.pageTemplates.publish.mutationOptions({
      onSuccess: async (published) => {
        toast.success("Template published.");
        await onPublished?.({
          id: published.id,
          version: published.version,
          status: published.status,
        });
      },
      onError: (error) => {
        toast.error(error.message || "Could not publish the template.");
      },
    }),
  );

  const unpublish = useMutation(
    trpc.pageTemplates.unpublish.mutationOptions({
      onSuccess: async () => {
        toast.success("Template unpublished.");
        await onUnpublished?.();
      },
      onError: (error) => {
        toast.error(error.message || "Could not unpublish the template.");
      },
    }),
  );

  return {
    publish,
    unpublish,
    isPublishing: publish.isPending || unpublish.isPending,
  };
}
