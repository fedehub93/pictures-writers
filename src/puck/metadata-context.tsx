"use client";
import "client-only";

import { createContext, useContext, type ReactNode } from "react";

import type { Metadata } from "@puckeditor/core";

/**
 * The Puck metadata bag, exposed to editor field controls.
 *
 * Puck hands metadata to block renders, but a custom field only receives the
 * value it edits. Authoring controls that need Installation data — such as the
 * category options of a collection block — read the same server snapshot here
 * instead of issuing a browser request of their own.
 */
const PuckMetadataContext = createContext<Metadata | undefined>(undefined);

export function PuckMetadataProvider({
  value,
  children,
}: {
  value?: Metadata;
  children: ReactNode;
}) {
  return (
    <PuckMetadataContext.Provider value={value}>
      {children}
    </PuckMetadataContext.Provider>
  );
}

export function usePuckMetadata(): Metadata | undefined {
  return useContext(PuckMetadataContext);
}
