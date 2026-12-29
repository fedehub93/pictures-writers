import type { LucideIcon } from "lucide-react";

import type { DynamicImageRef } from "@/shared/lib/dynamic-sources";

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

export type ImageFieldValue = ImageProps | DynamicImageRef;

export type ObjectFitType =
  | "fill"
  | "contain"
  | "cover"
  | "none"
  | "scale-down";
export type LoadingType = "lazy" | "eager";

export type FitOptionsType = {
  label: string;
  value: ObjectFitType;
};

export type LoadingOptionsType = {
  title: string;
  value: LoadingType;
  icon: LucideIcon;
};
