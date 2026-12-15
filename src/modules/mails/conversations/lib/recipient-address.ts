import * as z from "zod";

import { normalizeEmail } from "@/shared/lib/email";

export const MAX_RECIPIENTS_PER_FIELD = 50;
export const MAX_RECIPIENTS_TOTAL = 100;

export const recipientAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email({ error: "A valid recipient address is required" });

export const isValidRecipientAddress = (raw: string): boolean =>
  recipientAddressSchema.safeParse(raw).success;

export type RecipientFieldValue = {
  /** Validated canonical addresses shown as chips. */
  addresses: string[];
  /** Pending text in the inline input; never converted unless valid. */
  input: string;
};

export type RecipientTokenResult = {
  value: RecipientFieldValue;
  /** Messages for the user when valid tokens were rejected. */
  notices: string[];
};

/**
 * Fold raw address tokens into a recipient field: valid addresses become
 * canonical chips, duplicates in the field are ignored, over-limit addresses
 * are rejected with a notice, and invalid text stays in the input.
 */
export function addRecipientTokens(
  current: RecipientFieldValue,
  rawTokens: string[],
): RecipientTokenResult {
  const addresses = [...current.addresses];
  const invalid: string[] = [];
  let overLimit = false;

  for (const rawToken of rawTokens) {
    const token = rawToken.trim();
    if (!token) continue;

    if (!isValidRecipientAddress(token)) {
      invalid.push(token);
      continue;
    }

    const canonical = normalizeEmail(token) ?? token;
    if (addresses.includes(canonical)) continue;

    if (addresses.length >= MAX_RECIPIENTS_PER_FIELD) {
      overLimit = true;
      continue;
    }

    addresses.push(canonical);
  }

  return {
    value: { addresses, input: invalid.join(", ") },
    notices: overLimit
      ? [`You can add at most ${MAX_RECIPIENTS_PER_FIELD} recipients to To`]
      : [],
  };
}
