import type { Data } from "@puckeditor/core";

import type { ContentStatus } from "@/generated/prisma";

import type { TemplateSample } from "@/puck/template/metadata";

import type { TemplatePageTypeValue } from "../registry";

export type TemplateSampleOption = TemplateSample;

export interface TemplateEditorVersion {
  id: string;
  version: number;
  status: ContentStatus;
}

export interface TemplateEditorState {
  rootId: string;
  name: string;
  pageType: TemplatePageTypeValue;
  version: TemplateEditorVersion;
}

export interface TemplateEditorData extends TemplateEditorState {
  version: TemplateEditorVersion & {
    puckData: Data | null;
  };
}
