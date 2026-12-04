"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * The reCAPTCHA site key is per-Installation and resolved on the server at
 * render, never inlined at build. The public layout passes it down as a prop;
 * a form helper receives it through this context. A missing key is a valid
 * state: the page renders and a form's verification step fails as it already
 * does today, never with a crash.
 */
const RecaptchaSiteKeyContext = createContext<string | undefined>(undefined);

export function RecaptchaSiteKeyProvider({
  siteKey,
  children,
}: {
  siteKey?: string | null;
  children: ReactNode;
}) {
  return (
    <RecaptchaSiteKeyContext.Provider value={siteKey ?? undefined}>
      {children}
    </RecaptchaSiteKeyContext.Provider>
  );
}

export function useRecaptchaSiteKey(): string | undefined {
  return useContext(RecaptchaSiteKeyContext);
}
