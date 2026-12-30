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
  AUTHOR_BOX_DEFAULT_PROPS,
  AUTHOR_BOX_SINGULAR_HEADING,
  resolveAuthorBoxLayout,
} from "./defaults";
import type { AuthorBoxLayout } from "./types";

const LAYOUT_OPTIONS: { value: AuthorBoxLayout; label: string }[] = [
  { value: "avatar-left", label: "Avatar left" },
  { value: "avatar-top", label: "Avatar on top" },
];

/** The optional heading override; an empty value keeps the automatic heading. */
export const AuthorBoxLabelField: CustomField<string | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined && value !== AUTHOR_BOX_DEFAULT_PROPS.label;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Heading"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <TextInput
          name={name}
          value={value}
          placeholder={AUTHOR_BOX_SINGULAR_HEADING}
          dynamic={false}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  },
};

/** The toggle that shows or hides each author's avatar. */
export const AuthorBoxShowAvatarField: CustomField<boolean | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined && value !== AUTHOR_BOX_DEFAULT_PROPS.showAvatar;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Avatar"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <SwitchInput
          name={name}
          label="Show avatar"
          checked={value ?? AUTHOR_BOX_DEFAULT_PROPS.showAvatar}
          onChange={(checked) => onChange(checked)}
        />
      </div>
    );
  },
};

/** The toggle that shows or hides each author's biography. */
export const AuthorBoxShowBioField: CustomField<boolean | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined && value !== AUTHOR_BOX_DEFAULT_PROPS.showBio;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Biography"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <SwitchInput
          name={name}
          label="Show biography"
          checked={value ?? AUTHOR_BOX_DEFAULT_PROPS.showBio}
          onChange={(checked) => onChange(checked)}
        />
      </div>
    );
  },
};

/** The layout select: avatar left (legacy default) or avatar on top. */
export const AuthorBoxLayoutField: CustomField<AuthorBoxLayout | undefined> = {
  type: "custom",
  render: ({ name, value, onChange }) => {
    const isModified =
      value !== undefined &&
      value !== AUTHOR_BOX_DEFAULT_PROPS.avatarLayout;

    return (
      <div className="flex flex-col gap-y-1 p-1">
        <PropHeader
          name={name}
          label="Layout"
          isModified={isModified}
          onReset={() => onChange(undefined)}
        />
        <Select
          value={resolveAuthorBoxLayout(value)}
          onValueChange={(next) => onChange(next as AuthorBoxLayout)}
        >
          <PanelSelectTrigger id={name} className="w-full">
            <SelectValue />
          </PanelSelectTrigger>
          <SelectContent>
            {LAYOUT_OPTIONS.map((option) => (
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
