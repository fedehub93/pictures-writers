"use client";
import "client-only";

import { Braces, ImageIcon, RabbitIcon, SnailIcon } from "lucide-react";
import { useState } from "react";

import { MediaType } from "@/generated/prisma";
import { useModal } from "@/app/(admin)/_hooks/use-modal-store";
import { sourcesForCategory } from "@/shared/lib/dynamic-picker";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { PANEL_CONTROL } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { SelectField } from "@/puck/components/select-input";
import { TextInput } from "@/puck/components/text-input";
import { SegmentedControl } from "@/puck/components/segmented-control";
import { DynamicSourcePopover } from "@/puck/fields/dynamic-values/source-popover";
import { useDynamicPickerSources } from "@/puck/fields/dynamic-values/use-dynamic-picker-sources";
import { getMediaBlurDataURL } from "@/modules/media/lib/media-metadata";
import type { MediaLibraryItem } from "@/modules/media/lib/media-library";
import type { MediaMetadata } from "@/modules/media/types";

import type { ImageProps } from "../../index";
import type { FitOptionsType, LoadingOptionsType } from "../../types";

const objectFitOptions = [
  { label: "Cover", value: "cover" },
  { label: "Contain", value: "contain" },
  { label: "Fill ", value: "fill" },
  { label: "None", value: "none" },
] satisfies FitOptionsType[];

const loadingOptions = [
  { title: "Lazy", value: "lazy", icon: SnailIcon },
  { title: "Eager", value: "eager", icon: RabbitIcon },
] satisfies LoadingOptionsType[];

const SNAPSHOT_KEYS = ["width", "height", "blurDataURL"] as const;
const CLEAR_SNAPSHOT: Partial<ImageProps> = {
  width: undefined,
  height: undefined,
  blurDataURL: undefined,
};

interface ImageViewProps {
  currentValues: Partial<ImageProps>;
  renderValues: ImageProps;
  resetProp: (key: keyof ImageProps) => void;
  onUpdate: (values: Partial<ImageProps>) => void;
  /** Replace the whole image with one dynamic image source. */
  onSelectDynamic?: (sourceKey: string) => void;
}

function snapshotFromMedia(media: MediaLibraryItem): Partial<ImageProps> {
  const snapshot: Partial<ImageProps> = {};
  const metadata = media.metadata as MediaMetadata | null | undefined;

  if (metadata && typeof metadata === "object") {
    if (typeof metadata.width === "number") snapshot.width = metadata.width;
    if (typeof metadata.height === "number") snapshot.height = metadata.height;
  }

  const blurDataURL = getMediaBlurDataURL(media);
  if (blurDataURL) snapshot.blurDataURL = blurDataURL;

  return snapshot;
}

export const ImageView = ({
  currentValues,
  renderValues,
  resetProp,
  onUpdate,
  onSelectDynamic,
}: ImageViewProps) => {
  const { onOpen } = useModal();
  const [showUrl, setShowUrl] = useState(false);
  const allSources = useDynamicPickerSources();
  const canPickDynamic =
    Boolean(onSelectDynamic) &&
    sourcesForCategory(allSources, "image").length > 0;

  const hasImage = Boolean(renderValues.src);
  const hasSnapshot = SNAPSHOT_KEYS.some(
    (key) => renderValues[key] !== undefined,
  );

  const clearImage = () => {
    onUpdate({
      src: undefined,
      ...CLEAR_SNAPSHOT,
    });
  };

  const clearSnapshot = () => {
    if (!hasSnapshot) return;

    onUpdate(CLEAR_SNAPSHOT);
  };

  const openMediaPicker = () => {
    onOpen(
      "selectMedia",
      (media: MediaLibraryItem) => {
        const snapshot = snapshotFromMedia(media);
        const fillAlt = !renderValues.alt?.trim() ? media.altText : null;

        onUpdate({
          src: media.url || undefined,
          width: snapshot.width,
          height: snapshot.height,
          blurDataURL: snapshot.blurDataURL,
          ...(fillAlt ? { alt: fillAlt } : {}),
        });
      },
      { mediaType: MediaType.IMAGE },
    );
  };

  const toggleUrl = () => {
    if (!showUrl) clearSnapshot();
    setShowUrl((open) => !open);
  };

  return (
    <div className="flex flex-col gap-y-2 p-1">
      <div className="flex flex-col gap-y-4 p-1">
        <div className="flex flex-col gap-y-2">
          <PropHeader
            name="src"
            label="Image"
            isModified={
              SNAPSHOT_KEYS.some(
                (key) => currentValues[key] !== undefined,
              ) || currentValues.src !== undefined
            }
            onReset={clearImage}
          />

          <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted flex items-center justify-center">
            {renderValues.src ? (
              <img
                src={renderValues.src}
                alt={renderValues.alt || ""}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-y-1 text-xs text-muted-foreground">
                <ImageIcon className="size-6" strokeWidth={1.5} />
                <span>No image selected</span>
              </div>
            )}
            {canPickDynamic ? (
              <div className="absolute right-2 top-2">
                <DynamicSourcePopover
                  kind="image"
                  sources={allSources}
                  onPick={(sourceKey) => onSelectDynamic?.(sourceKey)}
                  align="end"
                  trigger={
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon-xs"
                      title="Dynamic value"
                      aria-label="Use dynamic image source"
                      className={cn(PANEL_CONTROL.fill, "backdrop-blur-sm")}
                    >
                      <Braces data-icon="inline-start" />
                    </Button>
                  }
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className={PANEL_CONTROL.box}
              onClick={openMediaPicker}
            >
              {hasImage ? "Change image" : "Choose from Media"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className={PANEL_CONTROL.box}
              aria-expanded={showUrl}
              aria-controls="image-url-field"
              onClick={toggleUrl}
            >
              Use URL
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={PANEL_CONTROL.box}
              disabled={!hasImage && !hasSnapshot}
              onClick={clearImage}
            >
              Remove
            </Button>
          </div>

          {showUrl && (
            <div id="image-url-field" className="flex flex-col gap-y-1">
              <label
                htmlFor="src"
                className="text-xs text-muted-foreground"
              >
                Image URL
              </label>
              <TextInput
                name="src"
                value={renderValues.src}
                dynamic={false}
                onChange={(newVal) =>
                  onUpdate({
                    src: newVal || undefined,
                    ...CLEAR_SNAPSHOT,
                  })
                }
                placeholder="https://example.com/image.jpg"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-4">
          <div className="flex flex-col gap-y-1">
            <PropHeader
              name="alt"
              label="Alt text"
              isModified={currentValues.alt !== undefined}
              onReset={() => resetProp("alt")}
            />
            <TextInput
              name="alt"
              value={renderValues.alt}
              onChange={(newVal) => onUpdate({ alt: newVal || undefined })}
              placeholder="Enter alt text"
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <PropHeader
              name="href"
              label="Link (opzionale)"
              isModified={currentValues.href !== undefined}
              onReset={() => resetProp("href")}
            />
            <TextInput
              name="href"
              value={renderValues.href ?? ""}
              dynamic={false}
              onChange={(newVal) => onUpdate({ href: newVal || undefined })}
              placeholder="https://example.com/about/"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 p-1 flex flex-col gap-y-4">
        <SelectField
          key="objectFit"
          name="objectFit"
          label="Object fit"
          placeholder="fill"
          options={objectFitOptions.map((o) => o.value)}
          currentValues={currentValues}
          renderValues={renderValues}
          resetProp={resetProp}
          update={onUpdate}
        />

        {/* Loading */}
        <div className="flex flex-col gap-y-1">
          <PropHeader
            name="loading"
            label="Loading (SEO)"
            isModified={currentValues.loading !== undefined}
            onReset={() => resetProp("loading")}
          />
          <SegmentedControl
            name="loading"
            value={renderValues.loading ?? "lazy"}
            onChange={(val) => onUpdate({ loading: val })}
            items={loadingOptions}
          />
        </div>
      </div>
    </div>
  );
};
