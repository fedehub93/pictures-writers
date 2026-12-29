"use client";

import "client-only";

import { Braces } from "lucide-react";

import type { DynamicImageRef } from "@/shared/lib/dynamic-sources";

import type { ImageProps } from "./types";
import { sourcesForCategory } from "@/shared/lib/dynamic-picker";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";

import { PANEL_CONTROL } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { DynamicSourcePopover } from "@/puck/fields/dynamic-values/source-popover";
import { findPickerSource } from "@/puck/fields/dynamic-values/metadata";
import { useDynamicPickerSources } from "@/puck/fields/dynamic-values/use-dynamic-picker-sources";

/**
 * The whole-value dynamic Image field: the prop holds exactly one image source
 * (`{ kind: "dynamic", sourceKey }`) instead of an authored ImageProps. The
 * chosen source shows as a chip/badge in place of the authored value, with the
 * sample image previewed behind it and the picker available to change it.
 */
export function DynamicImageField({
  value,
  onChange,
}: {
  value: DynamicImageRef;
  onChange: (value: DynamicImageRef | ImageProps) => void;
}) {
  const allSources = useDynamicPickerSources();
  const imageSources = sourcesForCategory(allSources, "image");
  const source = findPickerSource(allSources, value.sourceKey);
  const label = source?.label ?? value.sourceKey;
  const previewSrc = source?.preview ?? "";

  return (
    <div className="flex flex-col gap-y-2 p-1">
      <PropHeader
        name="image"
        label="Image"
        isModified
        onReset={() => onChange({})}
      />

      <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted flex items-center justify-center">
        {previewSrc ? (
          // The preview address is a validated registry image source.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewSrc}
            alt={label}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-xs text-muted-foreground">
            No image selected
          </span>
        )}
        <Badge className="absolute left-2 top-2 gap-1">
          <Braces data-icon="inline-start" />
          Dynamic · {label}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {imageSources.length > 0 ? (
          <DynamicSourcePopover
            kind="image"
            sources={allSources}
            onPick={(sourceKey) => onChange({ kind: "dynamic", sourceKey })}
            align="end"
            trigger={
              <Button
                type="button"
                variant="outline"
                className={PANEL_CONTROL.box}
              >
                Change source
              </Button>
            }
          />
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className={PANEL_CONTROL.box}
          onClick={() => onChange({})}
        >
          Use custom image
        </Button>
      </div>
    </div>
  );
}
