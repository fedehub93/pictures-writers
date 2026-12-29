"use client";

import "client-only";

import { PencilIcon } from "lucide-react";
import Link from "next/link";

import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";
import { Button } from "@/shared/ui/button";

/**
 * Link to a template's builder. Gated by the update permission, which also
 * gates the builder route itself, so a reader never reaches a dead end.
 */
export const TemplateEditAction = ({ rootId }: { rootId: string }) => {
  const canUpdate = usePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE);
  if (!canUpdate) return null;

  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={`/admin/page-templates/${rootId}`}>
        <PencilIcon data-icon="inline-start" />
        Edit
      </Link>
    </Button>
  );
};
