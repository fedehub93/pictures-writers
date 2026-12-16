"use client";
import "client-only";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { toast } from "sonner";

import {
  addRecipientTokensToField,
  isValidRecipientAddress,
  RECIPIENT_FIELD_LABELS,
  type RecipientFieldKey,
  type RecipientFieldValue,
  type RecipientFieldsValue,
} from "@/modules/mails/conversations/lib/recipient-address";
import { cn } from "@/shared/lib/utils";

export type { RecipientFieldValue, RecipientFieldsValue };

interface RecipientFieldsProps {
  value: RecipientFieldsValue;
  onChange: (value: RecipientFieldsValue) => void;
  disabled?: boolean;
}

const SPLIT_SEPARATORS = /[\s,;]+/;

const hasContent = (field: RecipientFieldValue) =>
  field.addresses.length > 0 || field.input !== "";

/**
 * Recipient fields of the New message composer: To is always visible, while Cc
 * and Bcc stay hidden behind reveal links on the To row and remain visible for
 * the composition once opened. Valid addresses become removable chips, while
 * invalid text stays editable and flagged. Text is committed on Enter, comma,
 * semicolon, Tab, blur and paste.
 */
export const RecipientFields = ({
  value,
  onChange,
  disabled = false,
}: RecipientFieldsProps) => {
  const [ccRevealed, setCcRevealed] = useState(false);
  const [bccRevealed, setBccRevealed] = useState(false);

  // A field holding anything stays visible so addressed text can never be
  // hidden; once revealed it stays visible for the composition session.
  const showCc = ccRevealed || hasContent(value.cc);
  const showBcc = bccRevealed || hasContent(value.bcc);

  const applyTokens = (key: RecipientFieldKey, rawTokens: string[]) => {
    const result = addRecipientTokensToField(value, key, rawTokens);

    for (const notice of new Set(result.notices)) {
      toast.error(notice);
    }
    onChange(result.fields);
  };

  const commitSeparated = (key: RecipientFieldKey, rawText: string) => {
    applyTokens(
      key,
      rawText
        .split(/[,;]/)
        .map((token) => token.trim())
        .filter(Boolean),
    );
  };

  const commitInput = (key: RecipientFieldKey) => {
    const field = value[key];
    if (field.input.trim() === "") {
      if (field.input !== "") {
        onChange({ ...value, [key]: { ...field, input: "" } });
      }
      return;
    }

    commitSeparated(key, field.input);
  };

  const removeAddress = (key: RecipientFieldKey, address: string) => {
    const field = value[key];
    onChange({
      ...value,
      [key]: {
        ...field,
        addresses: field.addresses.filter((item) => item !== address),
      },
    });
  };

  const renderField = (key: RecipientFieldKey) => {
    const label = RECIPIENT_FIELD_LABELS[key];
    const field = value[key];
    const trimmedInput = field.input.trim();
    const isInvalid =
      trimmedInput !== "" && !isValidRecipientAddress(trimmedInput);

    return (
      <div
        key={key}
        data-recipient-field={key}
        className="flex items-start gap-2 border-t px-4 py-2"
      >
        <span className="w-14 shrink-0 pt-1 text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {field.addresses.map((address) => (
            <span
              key={address}
              className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border bg-background py-1 pr-1 pl-2 text-sm"
            >
              <span className="min-w-0 truncate">{address}</span>
              <button
                type="button"
                onClick={() => removeAddress(key, address)}
                disabled={disabled}
                aria-label={`Remove ${address}`}
                className="shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                <XIcon className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            type="text"
            value={field.input}
            disabled={disabled}
            placeholder={
              field.addresses.length === 0 ? "recipient@example.com" : undefined
            }
            aria-label={label}
            aria-invalid={isInvalid || undefined}
            onChange={(event) => {
              const next = event.target.value;
              if (/[,;]/.test(next)) {
                commitSeparated(key, next);
                return;
              }
              onChange({ ...value, [key]: { ...field, input: next } });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitInput(key);
                return;
              }
              if (event.key === "," || event.key === ";") {
                event.preventDefault();
                commitInput(key);
                return;
              }
              if (event.key === "Tab") {
                commitInput(key);
                return;
              }
              if (
                event.key === "Backspace" &&
                field.input === "" &&
                field.addresses.length > 0
              ) {
                event.preventDefault();
                onChange({
                  ...value,
                  [key]: {
                    ...field,
                    addresses: field.addresses.slice(0, -1),
                  },
                });
              }
            }}
            onBlur={() => commitInput(key)}
            onPaste={(event) => {
              const text = event.clipboardData?.getData("text/plain") ?? "";
              if (!text) return;
              event.preventDefault();
              const pending = field.input.trim();
              applyTokens(key, [
                ...(pending ? [pending] : []),
                ...text.split(SPLIT_SEPARATORS),
              ]);
            }}
            className={cn(
              "h-7 min-w-32 flex-1 border-0 bg-transparent p-0 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50",
              isInvalid &&
                "text-destructive underline decoration-dashed underline-offset-4",
            )}
          />
        </div>
        {key === "to" && (!showCc || !showBcc) && (
          <div className="flex shrink-0 items-center gap-2 pt-1">
            {!showCc && (
              <button
                type="button"
                onClick={() => setCcRevealed(true)}
                disabled={disabled}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                Cc
              </button>
            )}
            {!showBcc && (
              <button
                type="button"
                onClick={() => setBccRevealed(true)}
                disabled={disabled}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
              >
                Bcc
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {renderField("to")}
      {showCc && renderField("cc")}
      {showBcc && renderField("bcc")}
    </>
  );
};
