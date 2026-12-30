"use client";
import "client-only";

import type { CustomField } from "@puckeditor/core";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { TextInput } from "@/puck/components/text-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import {
  NEWSLETTER_BUTTON_VARIANT_OPTIONS,
  NEWSLETTER_DEFAULT_PROPS,
  resolveNewsletterButtonVariant,
} from "./defaults";
import type { NewsletterButtonVariant } from "./types";

type NewsletterTextKey =
  | "emailPlaceholder"
  | "buttonLabel"
  | "successMessage"
  | "errorMessage"
  | "formLocation";

function createNewsletterTextField(
  key: NewsletterTextKey,
  label: string,
  options: { dynamic?: boolean } = {},
): CustomField<string | undefined> {
  const defaultValue = NEWSLETTER_DEFAULT_PROPS[key];

  return {
    type: "custom",
    render: ({ name, value, onChange }) => {
      const isModified = value !== undefined && value !== defaultValue;
      const dynamic = options.dynamic ?? true;

      return (
        <div className="flex flex-col gap-y-1 p-1">
          <PropHeader
            name={name}
            label={label}
            isModified={isModified}
            onReset={() => onChange(undefined)}
          />
          <TextInput
            name={name}
            value={value}
            placeholder={defaultValue}
            dynamic={dynamic ? "text" : false}
            onChange={(next) => onChange(next)}
          />
        </div>
      );
    },
  };
}

export const NewsletterEmailPlaceholderField = createNewsletterTextField(
  "emailPlaceholder",
  "Email placeholder",
);

export const NewsletterButtonLabelField = createNewsletterTextField(
  "buttonLabel",
  "Button label",
);

export const NewsletterSuccessMessageField = createNewsletterTextField(
  "successMessage",
  "Success message",
);

/** The error panel tail; defaults to the Installation contact email token. */
export const NewsletterErrorMessageField = createNewsletterTextField(
  "errorMessage",
  "Error message",
);

/** The GTM form location, sent on the success event. */
export const NewsletterFormLocationField = createNewsletterTextField(
  "formLocation",
  "Form location",
  { dynamic: false },
);

/** The submit-button variant: default (legacy primary), secondary, outline, ghost. */
export const NewsletterButtonVariantField: CustomField<
  NewsletterButtonVariant | undefined
> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined && value !== NEWSLETTER_DEFAULT_PROPS.buttonVariant;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Button variant"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <Select
          value={resolveNewsletterButtonVariant(value)}
          onValueChange={(next) => onChange(next as NewsletterButtonVariant)}
        >
          <PanelSelectTrigger id={name} className="w-full">
            <SelectValue />
          </PanelSelectTrigger>
          <SelectContent>
            {NEWSLETTER_BUTTON_VARIANT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  },
};
