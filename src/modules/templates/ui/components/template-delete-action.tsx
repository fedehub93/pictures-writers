"use client";

import "client-only";

import { Trash2Icon } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";

import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";

/**
 * Delete a template root, behind a confirmation: the versions and every
 * assignment rule referencing it cascade, so the pages it served immediately
 * fall back to the previous rendering.
 */
export const TemplateDeleteAction = ({
  rootId,
  name,
}: {
  rootId: string;
  name: string;
}) => {
  const trpc = useTRPC();
  const router = useRouter();
  const canDelete = usePermission(PERMISSIONS.PAGE_TEMPLATES_DELETE);

  const deleteTemplate = useMutation(
    trpc.pageTemplates.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Template deleted.");
        router.refresh();
      },
      onError: (error) => {
        toast.error(error.message || "Could not delete the template.");
      },
    }),
  );

  if (!canDelete) return null;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={deleteTemplate.isPending}>
          <Trash2Icon data-icon="inline-start" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Its versions and assignment rules are deleted with it. The pages it
            served immediately fall back to the previous rendering.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteTemplate.mutate({ rootId })}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
