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

export const RECIPIENT_FIELD_KEYS = ["to", "cc", "bcc"] as const;

export type RecipientFieldKey = (typeof RECIPIENT_FIELD_KEYS)[number];

export const RECIPIENT_FIELD_LABELS: Record<RecipientFieldKey, string> = {
  to: "To",
  cc: "Cc",
  bcc: "Bcc",
};

export type RecipientFieldValue = {
  /** Validated canonical addresses shown as chips. */
  addresses: string[];
  /** Pending text in the inline input; never converted unless valid. */
  input: string;
};

export type RecipientFieldsValue = Record<
  RecipientFieldKey,
  RecipientFieldValue
>;

export function emptyRecipientFields(): RecipientFieldsValue {
  return {
    to: { addresses: [], input: "" },
    cc: { addresses: [], input: "" },
    bcc: { addresses: [], input: "" },
  };
}

export type OtherRecipientField = {
  label: string;
  addresses: string[];
};

export type AddRecipientOptions = {
  /** Field name used in limit notices. */
  fieldLabel: string;
  /** The other recipient fields, checked for cross-field duplicates. */
  otherFields: OtherRecipientField[];
  /** Total chips across every recipient field before this commit. */
  totalCount: number;
};

export type RecipientTokenResult = {
  value: RecipientFieldValue;
  /** Messages for the user when valid tokens were rejected. */
  notices: string[];
};

export type AddRecipientToFieldResult = {
  fields: RecipientFieldsValue;
  /** Messages for the user when valid tokens were rejected. */
  notices: string[];
};

/**
 * Fold raw address tokens into a recipient field: valid addresses become
 * canonical chips, duplicates in the field are ignored, addresses already in
 * another field are rejected with a notice, over-limit addresses are rejected
 * with a notice, and invalid text stays in the input.
 */
function addRecipientTokens(
  current: RecipientFieldValue,
  rawTokens: string[],
  options: AddRecipientOptions,
): RecipientTokenResult {
  const { fieldLabel, otherFields, totalCount } = options;
  const addresses = [...current.addresses];
  const invalid: string[] = [];
  const notices: string[] = [];
  let total = totalCount;
  let overFieldLimit = false;
  let overTotalLimit = false;

  for (const rawToken of rawTokens) {
    const token = rawToken.trim();
    if (!token) continue;

    if (!isValidRecipientAddress(token)) {
      invalid.push(token);
      continue;
    }

    const canonical = normalizeEmail(token) ?? token;
    if (addresses.includes(canonical)) continue;

    const other = otherFields.find((field) =>
      field.addresses.includes(canonical),
    );
    if (other) {
      const notice = `${canonical} is already added to ${other.label}`;
      if (!notices.includes(notice)) notices.push(notice);
      continue;
    }

    if (addresses.length >= MAX_RECIPIENTS_PER_FIELD) {
      overFieldLimit = true;
      continue;
    }

    if (total >= MAX_RECIPIENTS_TOTAL) {
      overTotalLimit = true;
      continue;
    }

    addresses.push(canonical);
    total += 1;
  }

  if (overFieldLimit) {
    notices.push(
      `You can add at most ${MAX_RECIPIENTS_PER_FIELD} recipients to ${fieldLabel}`,
    );
  }
  if (overTotalLimit) {
    notices.push(
      `You can add at most ${MAX_RECIPIENTS_TOTAL} recipients in total`,
    );
  }

  return {
    value: { addresses, input: invalid.join(", ") },
    notices,
  };
}

/**
 * Add tokens to one recipient field of the composer, reading the other fields
 * for cross-field duplicates and the combined recipient limit.
 */
export function addRecipientTokensToField(
  fields: RecipientFieldsValue,
  key: RecipientFieldKey,
  rawTokens: string[],
): AddRecipientToFieldResult {
  const otherFields = RECIPIENT_FIELD_KEYS.filter(
    (other) => other !== key,
  ).map((other) => ({
    label: RECIPIENT_FIELD_LABELS[other],
    addresses: fields[other].addresses,
  }));
  const totalCount = RECIPIENT_FIELD_KEYS.reduce(
    (sum, other) => sum + fields[other].addresses.length,
    0,
  );
  const result = addRecipientTokens(fields[key], rawTokens, {
    fieldLabel: RECIPIENT_FIELD_LABELS[key],
    otherFields,
    totalCount,
  });

  return {
    fields: { ...fields, [key]: result.value },
    notices: result.notices,
  };
}

export type CommitRecipientFieldsResult = {
  value: RecipientFieldsValue;
  notices: string[];
  /** First field holding invalid text, if any. */
  invalidField: RecipientFieldKey | null;
};

/**
 * Commit the pending input of every recipient field in order (To, Cc, Bcc),
 * checking cross-field duplicates and the combined recipient limit as chips
 * are added. Used by Send so no addressed field can be sent uncommitted.
 */
export function commitRecipientFields(
  value: RecipientFieldsValue,
): CommitRecipientFieldsResult {
  let next = value;
  const notices: string[] = [];
  let invalidField: RecipientFieldKey | null = null;

  for (const key of RECIPIENT_FIELD_KEYS) {
    const result = addRecipientTokensToField(next, key, [next[key].input]);
    next = result.fields;
    notices.push(...result.notices);
    if (invalidField === null && next[key].input.trim() !== "") {
      invalidField = key;
    }
  }

  return { value: next, notices, invalidField };
}
