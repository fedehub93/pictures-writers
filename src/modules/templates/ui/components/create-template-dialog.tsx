"use client";

import "client-only";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";

import type { TemplatePageTypeValue } from "../../registry";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";

/**
 * Create a template of one page type and open its builder. The name is
 * display-only: identity is the id, so nothing here can collide.
 */
export const CreateTemplateDialog = ({
  pageType,
}: {
  pageType: TemplatePageTypeValue;
}) => {
  const trpc = useTRPC();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const canCreate = usePermission(PERMISSIONS.PAGE_TEMPLATES_CREATE);

  const createTemplate = useMutation(
    trpc.pageTemplates.create.mutationOptions({
      onSuccess: (created) => {
        toast.success("Template created.");
        setOpen(false);
        setName("");
        router.push(`/admin/page-templates/${created.rootId}`);
      },
      onError: (error) => {
        toast.error(error.message || "Could not create the template.");
      },
    }),
  );

  if (!canCreate) return null;

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createTemplate.mutate({ pageType, name: name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon data-icon="inline-start" />
          New template
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New template</DialogTitle>
          <DialogDescription>
            A template starts empty and stays private until you publish it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="template-name">Name</FieldLabel>
              <Input
                id="template-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Review posts"
                maxLength={200}
                required
                autoFocus
              />
            </Field>
          </FieldGroup>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createTemplate.isPending || name.trim().length === 0}
            >
              Create and edit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
