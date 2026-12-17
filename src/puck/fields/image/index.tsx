import { ImageIcon } from "lucide-react";

import { withAccordionField } from "@/puck/utils/with-accordion-field";

import { ImageView } from "./ui/view/image-view";
import type { LoadingType, ObjectFitType } from "./types";

export interface ImageProps {
  src?: string;
  alt?: string;
  href?: string;
  objectFit?: ObjectFitType;
  loading?: LoadingType;
  /** Snapshot of the chosen Media's intrinsic size; derived at pick time. */
  width?: number;
  height?: number;
  /** Blur placeholder captured from the chosen Media's metadata. */
  blurDataURL?: string;
}

export const ImageField = withAccordionField(
  "Image",
  <ImageIcon className="size-4 text-muted-foreground" />,
  ({
    onChange,
    value,
  }: {
    onChange: (value: ImageProps) => void;
    value?: ImageProps;
  }) => {
    const state = value ?? {};

    const update = (updates: Partial<ImageProps>) => {
      const next = {
        ...state,
        ...updates,
      };

      for (const key of Object.keys(next) as (keyof ImageProps)[]) {
        if (next[key] === undefined) delete next[key];
      }

      onChange(next);
    };

    const resetProp = (key: keyof ImageProps) => {
      const newState = { ...state };
      delete newState[key];

      onChange(newState);
    };

    return (
      <ImageView
        currentValues={state}
        renderValues={state}
        resetProp={resetProp}
        onUpdate={update}
      />
    );
  },
);
