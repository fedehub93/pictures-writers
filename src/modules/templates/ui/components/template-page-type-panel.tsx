"use client";

import {
  type TemplatePageTypeSection,
  getTemplateStatusLabel,
  getTemplateStatusVariant,
} from "../../lib/template-presentation";
import { formatDateTime } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Empty, EmptyDescription, EmptyTitle } from "@/shared/ui/empty";import { ScrollArea } from "@/shared/ui/scroll-area";
import { Separator } from "@/shared/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";

import { CreateTemplateDialog } from "./create-template-dialog";
import { TemplateAssignmentSelect } from "./template-assignment-select";
import { TemplateDeleteAction } from "./template-delete-action";
import { TemplateEditAction } from "./template-edit-action";

/**
 * One page type's panel: its assignment (type default plus per-category
 * overrides) and its templates. Everything mutation-shaped hides without the
 * matching permission, exactly as the spec's permission matrix fixes.
 */
export const TemplatePageTypePanel = ({
  section,
}: {
  section: TemplatePageTypeSection;
}) => {
  const overridden = section.categories.filter(
    (category) => category.templateRootId !== null,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle>{section.title}</CardTitle>
            <CardDescription>{section.description}</CardDescription>
          </div>
          <CreateTemplateDialog pageType={section.pageType} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Assignment
          </span>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm">Default template</span>
            <TemplateAssignmentSelect
              pageType={section.pageType}
              value={section.defaultTemplateRootId}
              templates={section.templates}
              className="w-[260px]"
              ariaLabel={`Default template for ${section.title}`}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            A template without a published version is skipped, so an unassigned
            or unpublished default keeps the built-in view.
          </p>
        </div>

        <Separator />

        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Category overrides ({overridden.length})
          </span>
          {section.categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This page type has no categories yet.
            </p>
          ) : (
            <ScrollArea className="max-h-72">
              <div className="flex flex-col gap-2 pr-3">
                {section.categories.map((category) => (
                  <div
                    key={category.id}
                    className="flex items-center justify-between gap-4"
                  >
                    <span className="truncate text-sm" title={category.slug}>
                      {category.title}
                    </span>
                    <TemplateAssignmentSelect
                      pageType={section.pageType}
                      categoryId={category.id}
                      value={category.templateRootId}
                      templates={section.templates}
                      noneLabel="No override"
                      className="w-[260px]"
                      ariaLabel={`Override for ${category.title}`}
                    />
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>

        <Separator />

        {section.templates.length === 0 ? (
          <Empty>
            <EmptyTitle>No templates yet</EmptyTitle>
            <EmptyDescription>
              Create the first template for this page type and design how its
              pages look.
            </EmptyDescription>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {section.templates.map((template) => (
                <TableRow key={template.rootId}>
                  <TableCell className="font-medium">
                    {template.name}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getTemplateStatusVariant(template.currentStatus)}>
                      {template.currentVersionNumber
                        ? `v${template.currentVersionNumber} · ${getTemplateStatusLabel(template.currentStatus)}`
                        : getTemplateStatusLabel(template.currentStatus)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {template.liveVersionNumber
                      ? `v${template.liveVersionNumber}`
                      : "—"}
                  </TableCell>
                  <TableCell>{formatDateTime(template.updatedAt)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <TemplateEditAction rootId={template.rootId} />
                      <TemplateDeleteAction
                        rootId={template.rootId}
                        name={template.name}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
