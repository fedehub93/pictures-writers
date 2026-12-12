import "server-only";

import { TRPCError } from "@trpc/server";

/**
 * Domain error codes raised by the Page root/version server layer. Kept as a
 * typed code (not a string message) so the tRPC boundary can map them without
 * depending on message text.
 */
export type PageErrorCode =
  | "NOT_FOUND"
  | "MISSING_FIELDS"
  | "HOME_NOT_PUBLISHED"
  | "HOME_ALREADY_ASSIGNED"
  | "HOME_SLUG_TAKEN"
  | "HOME_SLUG_LOCKED"
  | "HOME_PROTECTED"
  | "DUPLICATE_CSS_ID";

export class PageError extends Error {
  constructor(
    public readonly code: PageErrorCode,
    message: string,
  ) {
    super(message);
  }
}

interface MapPageErrorOptions {
  notFoundMessage?: string;
  internalMessage?: string;
}

const MESSAGES: Record<
  Exclude<PageErrorCode, "NOT_FOUND" | "MISSING_FIELDS">,
  string
> = {
  HOME_NOT_PUBLISHED:
    "La pagina deve essere pubblicata prima di diventare la Home.",
  HOME_ALREADY_ASSIGNED: "Questa Installation ha già una Home.",
  HOME_SLUG_TAKEN: 'Un\'altra pagina usa già lo slug interno "home".',
  HOME_SLUG_LOCKED:
    "Lo slug della Home non è modificabile: la pagina è servita su /.",
  HOME_PROTECTED: "La Home non può essere eliminata o messa offline.",
  DUPLICATE_CSS_ID:
    "Il documento contiene un CSS ID duplicato: ogni blocco deve avere un ID unico.",
};

/**
 * Translate a Page server error into the matching `TRPCError`. Any unexpected
 * error becomes an internal server error so the message text never leaks.
 */
export function toPageTrpcError(
  error: unknown,
  {
    notFoundMessage = "Page not found",
    internalMessage = "Errore durante il salvataggio della pagina.",
  }: MapPageErrorOptions = {},
): TRPCError {
  if (error instanceof TRPCError) {
    return error;
  }

  if (error instanceof PageError) {
    if (error.code === "NOT_FOUND") {
      return new TRPCError({ code: "NOT_FOUND", message: notFoundMessage });
    }

    if (error.code === "MISSING_FIELDS") {
      return new TRPCError({
        code: "BAD_REQUEST",
        message: "Missing required fields",
      });
    }

    // The server builds this message with the offending fragment, so it is
    // surfaced as-is instead of being replaced by the static fallback.
    if (error.code === "DUPLICATE_CSS_ID") {
      return new TRPCError({ code: "CONFLICT", message: error.message });
    }

    return new TRPCError({
      code: "CONFLICT",
      message: MESSAGES[error.code],
    });
  }

  return new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: internalMessage });
}
