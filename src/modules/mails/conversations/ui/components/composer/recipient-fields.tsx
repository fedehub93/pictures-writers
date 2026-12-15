"use client";
import "client-only";

import { XIcon } from "lucide-react";
import { toast } from "sonner";

import {
  addRecipientTokens,
  isValidRecipientAddress,
  type RecipientFieldValue,
} from "@/modules/mails/conversations/lib/recipient-address";
import { cn } from "@/shared/lib/utils";

export type { RecipientFieldValue };

interface RecipientFieldsProps {
  value: RecipientFieldValue;
  onChange: (value: RecipientFieldValue) => void;
  disabled?: boolean;
}

const SPLIT_SEPARATORS = /[\s,;]+/;

/**
 * Recipient field of the New message composer: validated addresses become
 * removable chips, while invalid text stays editable and flagged. Text is
 * committed on Enter, comma, semicolon, Tab, blur and paste.
 */
export const RecipientFields = ({
  value,
  onChange,
  disabled = false,
}: RecipientFieldsProps) => {
  const trimmedInput = value.input.trim();
  const isInvalid =
    trimmedInput !== "" && !isValidRecipientAddress(trimmedInput);

  const applyTokens = (rawTokens: string[]) => {
    const result = addRecipientTokens(value, rawTokens);
    for (const notice of result.notices) toast.error(notice);
    onChange(result.value);
  };

  const commitSeparated = (rawText: string) => {
    applyTokens(
      rawText
        .split(/[,;]/)
        .map((token) => token.trim())
        .filter(Boolean),
    );
  };

  const commitInput = () => {
    if (value.input.trim() === "") {
      if (value.input !== "") onChange({ ...value, input: "" });
      return;
    }

    commitSeparated(value.input);
  };

  const removeAddress = (address: string) => {
    onChange({
      ...value,
      addresses: value.addresses.filter((item) => item !== address),
    });
  };

  return (
    <div className="flex items-start gap-2 border-t px-4 py-2">
      <span className="w-14 shrink-0 pt-1 text-xs font-medium text-muted-foreground">
        To
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {value.addresses.map((address) => (
          <span
            key={address}
            className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border bg-background py-1 pr-1 pl-2 text-sm"
          >
            <span className="min-w-0 truncate">{address}</span>
            <button
              type="button"
              onClick={() => removeAddress(address)}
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
          value={value.input}
          disabled={disabled}
          placeholder={
            value.addresses.length === 0 ? "recipient@example.com" : undefined
          }
          aria-label="To"
          aria-invalid={isInvalid || undefined}
          onChange={(event) => {
            const next = event.target.value;
            if (/[,;]/.test(next)) {
              commitSeparated(next);
              return;
            }
            onChange({ ...value, input: next });
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitInput();
              return;
            }
            if (event.key === "," || event.key === ";") {
              event.preventDefault();
              commitInput();
              return;
            }
            if (event.key === "Tab") {
              commitInput();
              return;
            }
            if (
              event.key === "Backspace" &&
              value.input === "" &&
              value.addresses.length > 0
            ) {
              event.preventDefault();
              onChange({
                ...value,
                addresses: value.addresses.slice(0, -1),
              });
            }
          }}
          onBlur={commitInput}
          onPaste={(event) => {
            const text = event.clipboardData?.getData("text/plain") ?? "";
            if (!text) return;
            event.preventDefault();
            const pending = value.input.trim();
            applyTokens([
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
    </div>
  );
};
