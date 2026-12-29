"use client";

import "client-only";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";

import type { TemplatePageTypeValue } from "../../registry";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";

import type { TemplateSummary } from "../../lib/template-presentation";

const NONE_VALUE = "none";

function optionLabel(template: TemplateSummary): string {
  return template.hasLiveVersion
    ? template.name
    : `${template.name} (no published version)`;
}

/**
 * One assignment slot: the page type's default, or a single category override.
 * `categoryId` absent means the type default. Hidden — replaced by the current
 * value as plain text — without the publish permission, which the mutations
 * require explicitly.
 */
export const TemplateAssignmentSelect = ({
  pageType,
  categoryId,
  value,
  templates,
  noneLabel = "Built-in view",
  className,
  ariaLabel,
}: {
  pageType: TemplatePageTypeValue;
  categoryId?: string;
  value: string | null;
  templates: readonly TemplateSummary[];
  /** What the empty slot offers, e.g. "No override". */
  noneLabel?: string;
  className?: string;
  ariaLabel: string;
}) => {
  const trpc = useTRPC();
  const router = useRouter();
  const canAssign = usePermission(PERMISSIONS.PAGE_TEMPLATES_PUBLISH);

  const handleAssigned = {
    onSuccess: () => {
      toast.success("Assignment updated.");
      router.refresh();
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || "Could not update the assignment.");
    },
  };

  const assignDefault = useMutation(
    trpc.pageTemplates.assignDefault.mutationOptions(handleAssigned),
  );
  const assignCategory = useMutation(
    trpc.pageTemplates.assignCategory.mutationOptions(handleAssigned),
  );

  const selected = templates.find((template) => template.rootId === value);
  const selectedLabel = selected
    ? optionLabel(selected)
    : value === null
      ? noneLabel
      : "—";

  if (!canAssign) {
    return <span className="text-sm text-muted-foreground">{selectedLabel}</span>;
  }

  const onChange = (next: string) => {
    const templateRootId = next === NONE_VALUE ? null : next;
    if (categoryId) {
      assignCategory.mutate({ pageType, categoryId, templateRootId });
    } else {
      assignDefault.mutate({ pageType, templateRootId });
    }
  };

  return (
    <Select value={value ?? NONE_VALUE} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={NONE_VALUE}>{noneLabel}</SelectItem>
          {templates.length > 0 && (
            <SelectLabel>Templates of this page type</SelectLabel>
          )}
          {templates.map((template) => (
            <SelectItem key={template.rootId} value={template.rootId}>
              {optionLabel(template)}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};
