"use client";

import "client-only";

import type { Metadata } from "@puckeditor/core";
import { toast } from "sonner";

import {
  findUnknownDynamicTokensInValue,
  formatDynamicTokenReference,
} from "@/shared/lib/dynamic-token-grammar";

import { readDynamicPickerSources } from "./metadata";

/** The human-readable save warning naming every token outside the registry. */
export function formatUnrecognizedTokensWarning(
  tokens: readonly string[],
): string {
  const names = tokens.map(formatDynamicTokenReference).join(", ");
  return `Unrecognized token${tokens.length > 1 ? "s" : ""} ${names} — these will render as literal text.`;
}

/**
 * Find and name every token the saved document uses that the active registry
 * does not know. Returns the unknown keys and shows a non-blocking warning;
 * saving continues because the published render is fail-safe literal anyway.
 */
export function warnUnrecognizedDynamicTokens(
  data: unknown,
  metadata: Metadata | undefined,
  fallbackKnownKeys: Iterable<string> = [],
): string[] {
  const catalogKeys = readDynamicPickerSources(metadata).map(
    (source) => source.key,
  );
  const keys = catalogKeys.length > 0 ? catalogKeys : [...fallbackKnownKeys];
  if (keys.length === 0) return [];

  const knownKeys = new Set(keys);
  const unknown = findUnknownDynamicTokensInValue(data, knownKeys);

  if (unknown.length > 0) {
    toast.warning(formatUnrecognizedTokensWarning(unknown));
  }

  return unknown;
}
