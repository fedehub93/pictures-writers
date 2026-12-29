"use client";

import "client-only";

import { useMemo } from "react";

import type { DynamicPickerSource } from "@/shared/lib/dynamic-picker";

import { usePuckMetadata } from "@/puck/metadata-context";

import { readDynamicPickerSources } from "./metadata";

/**
 * The picker catalog from the Puck metadata bag (`usePuckMetadata`), validated
 * and memoised on the snapshot identity. Fields call this once and filter by
 * their compatibility kind; without a catalog every control keeps its
 * pre-dynamic appearance.
 */
export function useDynamicPickerSources(): DynamicPickerSource[] {
  const metadata = usePuckMetadata();
  return useMemo(() => readDynamicPickerSources(metadata), [metadata]);
}
