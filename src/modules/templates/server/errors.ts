import "server-only";

import { TRPCError } from "@trpc/server";
import { Prisma } from "@/generated/prisma";

/**
 * Domain error codes raised by the Page template root/version server layer.
 * Kept as a typed code (not a string message) so the tRPC boundary can map
 * them without depending on message text.
 */
export type PageTemplateErrorCode =
  | "NOT_FOUND"
  | "STALE_VERSION"
  | "DUPLICATE_CSS_ID"
  | "TYPE_MISMATCH"
  | "SCOPE_NOT_ADMITTED"
  | "ASSIGNMENT_CONFLICT";

export class PageTemplateError extends Error {
  constructor(
    public readonly code: PageTemplateErrorCode,
    message: string,
  ) {
    super(message);
  }
}

interface MapPageTemplateErrorOptions {
  notFoundMessage?: string;
  staleMessage?: string;
  internalMessage?: string;
}

/**
 * Translate a Page template server error into the matching `TRPCError`. Any
 * unexpected error becomes an internal server error so the message text never
 * leaks.
 */
export function toPageTemplateTrpcError(
  error: unknown,
  {
    notFoundMessage = "Template non trovato",
    staleMessage = "La versione del template non è più quella corrente. Ricarica la pagina.",
    internalMessage = "Errore durante il salvataggio del template.",
  }: MapPageTemplateErrorOptions = {},
): TRPCError {
  if (error instanceof TRPCError) {
    return error;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    // Two concurrent writes claimed the same assignment slot; the partial
    // unique index kept the rule set consistent, so a retry resolves it.
    return new TRPCError({
      code: "CONFLICT",
      message:
        "Un'altra modifica ha reclamato lo stesso assegnamento. Riprova.",
    });
  }

  if (error instanceof PageTemplateError) {
    if (error.code === "STALE_VERSION") {
      return new TRPCError({ code: "CONFLICT", message: staleMessage });
    }

    // The server builds this message with the offending fragment, so it is
    // surfaced as-is instead of being replaced by the static fallback.
    if (error.code === "DUPLICATE_CSS_ID") {
      return new TRPCError({ code: "CONFLICT", message: error.message });
    }

    if (error.code === "ASSIGNMENT_CONFLICT") {
      return new TRPCError({ code: "CONFLICT", message: error.message });
    }

    if (error.code === "TYPE_MISMATCH") {
      return new TRPCError({
        code: "BAD_REQUEST",
        message: "Il template serve un altro tipo di pagina.",
      });
    }

    if (error.code === "SCOPE_NOT_ADMITTED") {
      return new TRPCError({
        code: "BAD_REQUEST",
        message: "Questo tipo di pagina non ammette l'assegnamento richiesto.",
      });
    }

    return new TRPCError({ code: "NOT_FOUND", message: notFoundMessage });
  }

  return new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: internalMessage,
  });
}
