import { ImageIcon } from "lucide-react";

import { isDynamicImageRef } from "@/shared/lib/dynamic-sources";

import { withAccordionField } from "@/puck/utils/with-accordion-field";

import { DynamicImageField } from "./dynamic-field";
import { ImageView } from "./ui/view/image-view";
import type { ImageFieldValue, ImageProps } from "./types";

export type { ImageFieldValue, ImageProps } from "./types";

export const ImageField = withAccordionField(
  "Image",
  <ImageIcon className="size-4 text-muted-foreground" />,
  ({
    onChange,
    value,
  }: {
    onChange: (value: ImageFieldValue) => void;
    value?: ImageFieldValue;
  }) => {
    if (isDynamicImageRef(value)) {
      return <DynamicImageField value={value} onChange={onChange} />;
    }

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
        onSelectDynamic={(sourceKey) =>
          onChange({ kind: "dynamic", sourceKey })
        }
      />
    );
  },
);
