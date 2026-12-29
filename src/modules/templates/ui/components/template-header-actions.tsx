"use client";

import "client-only";

import { useState } from "react";
import { EyeIcon, EyeOffIcon, Loader2Icon, SaveIcon } from "lucide-react";
import { createUsePuck, type Config } from "@puckeditor/core";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";

import { usePuckMetadata } from "@/puck/metadata-context";
import { warnUnrecognizedDynamicTokens } from "@/puck/fields/dynamic-values/warn-unrecognized-tokens";

import { getDynamicSourceDefinitionsForPageType } from "@/modules/templates/registry";

import {
  getTemplateStatusLabel,
  getTemplateStatusVariant,
} from "../../lib/template-presentation";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { usePermission } from "@/shared/providers/authorization-provider";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

import { useTemplatePublishing } from "../hooks/use-template-publishing";
import type { TemplateEditorState, TemplateSampleOption } from "../types";
import { TemplateSampleSelect } from "./template-sample-select";

const usePuck = createUsePuck<Config>();

export const TemplateHeaderActions = ({
  template,
  sampleOptions,
  selectedSampleId,
}: {
  template: TemplateEditorState;
  sampleOptions: readonly TemplateSampleOption[];
  selectedSampleId: string | null;
}) => {
  const trpc = useTRPC();
  const metadata = usePuckMetadata();
  const appState = usePuck((state) => state.appState);
  const [editorState, setEditorState] = useState(template);
  const canUpdate = usePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE);
  const canPublish = usePermission(PERMISSIONS.PAGE_TEMPLATES_PUBLISH);

  const isPublished = editorState.version.status === "PUBLISHED";

  const updateTemplate = useMutation(
    trpc.pageTemplates.update.mutationOptions({
      onSuccess: (saved) => {
        setEditorState((current) => ({
          ...current,
          rootId: saved.rootId,
          version: {
            id: saved.id,
            version: saved.version,
            status: saved.status,
          },
        }));
      },
      onError: (error) => {
        toast.error(error.message || "Could not save the template.");
      },
    }),
  );

  const { publish, unpublish, isPublishing } = useTemplatePublishing({
    onPublished: async (published) => {
      setEditorState((current) => ({
        ...current,
        version: published,
      }));
    },
    onUnpublished: async () => {
      setEditorState((current) => ({
        ...current,
        version: { ...current.version, status: "CHANGED" },
      }));
    },
  });

  const isSaving = updateTemplate.isPending;
  const isBusy = isSaving || isPublishing;

  const warnUnknownTokens = () =>
    warnUnrecognizedDynamicTokens(
      appState.data,
      metadata,
      getDynamicSourceDefinitionsForPageType(template.pageType).map(
        (definition) => definition.key,
      ),
    );

  const onSave = async () => {
    warnUnknownTokens();
    try {
      await updateTemplate.mutateAsync({
        id: editorState.version.id,
        rootId: editorState.rootId,
        puckData: appState.data,
      });
      toast.success("Template saved.");
    } catch {
      // The mutation surfaces its own error toast.
    }
  };

  const onTogglePublish = async () => {
    if (isPublished) {
      unpublish.mutate({ rootId: editorState.rootId });
      return;
    }

    // Save first, then publish the row the save returned: it forks when the
    // current version is live and stays the same row otherwise, so canvas
    // edits can never stay offline after a publish (the Site region lesson).
    try {
      warnUnknownTokens();
      const saved = await updateTemplate.mutateAsync({
        id: editorState.version.id,
        rootId: editorState.rootId,
        puckData: appState.data,
      });
      await publish.mutateAsync({
        id: saved.id,
        rootId: saved.rootId,
      });
    } catch {
      // Both mutations surface their own error toast.
    }
  };

  return (
    <div className="flex items-center gap-2">
      <TemplateSampleSelect
        options={sampleOptions}
        selectedId={selectedSampleId}
      />

      {!isPublished && (
        <Badge
          variant="outline"
          className="border-amber-300 bg-amber-50 text-amber-800"
          title="This draft is not serving its page type yet. Publish saves it and puts it live."
        >
          Not live
        </Badge>
      )}

      <Badge variant={getTemplateStatusVariant(editorState.version.status)}>
        v{editorState.version.version} ·{" "}
        {getTemplateStatusLabel(editorState.version.status)}
      </Badge>

      {canUpdate && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isBusy}
          onClick={onSave}
        >
          {isSaving ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <SaveIcon data-icon="inline-start" />
          )}
          Save
        </Button>
      )}

      {canPublish && (
        <Button
          type="button"
          variant={isPublished ? "destructive" : "default"}
          size="sm"
          disabled={isBusy}
          onClick={onTogglePublish}
        >
          {isPublishing ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : isPublished ? (
            <EyeOffIcon data-icon="inline-start" />
          ) : (
            <EyeIcon data-icon="inline-start" />
          )}
          {isPublished ? "Unpublish" : "Publish"}
        </Button>
      )}
    </div>
  );
};
