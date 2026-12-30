"use client";
import "client-only";

import type { CustomField } from "@puckeditor/core";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { SwitchInput } from "@/puck/components/switch-input";
import { TextInput } from "@/puck/components/text-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import {
  POST_TERMS_DEFAULT_LABEL,
  POST_TERMS_DEFAULT_SHOW_ICON,
  POST_TERMS_DEFAULT_TAXONOMY,
} from "./defaults";
import type { PostTermsTaxonomy } from "./types";

const TAXONOMY_OPTIONS: { value: PostTermsTaxonomy; label: string }[] = [
  { value: "tags", label: "Tags" },
  { value: "categories", label: "Categories" },
];

function resolveTaxonomy(value: unknown): PostTermsTaxonomy {
  return value === "categories" ? "categories" : POST_TERMS_DEFAULT_TAXONOMY;
}

/** The taxonomy select: Tags (default) or Categories. */
export const PostTermsTaxonomyField: CustomField<PostTermsTaxonomy | undefined> =
  {
    type: "custom",
    render: ({ name, value, onChange }) => {
      const isModified =
        value !== undefined && value !== POST_TERMS_DEFAULT_TAXONOMY;

      return (
        <div className="flex flex-col gap-y-1 p-1">
          <PropHeader
            name={name}
            label="Taxonomy"
            isModified={isModified}
            onReset={() => onChange(undefined)}
          />
          <Select
            value={resolveTaxonomy(value)}
            onValueChange={(next) => onChange(next as PostTermsTaxonomy)}
          >
            <PanelSelectTrigger id={name} className="w-full">
              <SelectValue />
            </PanelSelectTrigger>
            <SelectContent>
              {TAXONOMY_OPTIONS.map((option) => (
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

/** The plain-text label above the chips; an empty value hides the row. */
export const PostTermsLabelField: CustomField<string | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified = value !== undefined && value !== POST_TERMS_DEFAULT_LABEL;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Label"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <TextInput
          name={name}
          value={value}
          placeholder={POST_TERMS_DEFAULT_LABEL}
          dynamic={false}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  },
};

/** The toggle that shows or hides the legacy tag icon before the label. */
export const PostTermsShowIconField: CustomField<boolean | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined && value !== POST_TERMS_DEFAULT_SHOW_ICON;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Icon"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <SwitchInput
          name={name}
          label="Show tag icon"
          checked={value ?? POST_TERMS_DEFAULT_SHOW_ICON}
          onChange={(checked) => onChange(checked)}
        />
      </div>
    );
  },
};
