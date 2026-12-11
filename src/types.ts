import { ReactNode } from "react";
import { HTMLContent, JSONContent } from "@tiptap/core";
import type {
  Seo,
  Settings,
  SocialChannel,
  SocialKey,
  WidgetType,
} from "@/generated/prisma";

import type { Data } from "@puckeditor/core";

import type { FormRootInstance } from "./modules/forms/builder/types/core";
import type { DashboardWidgets as DashboardWidgetsType } from "./shared/dashboard/types";
import type { ProductMetadata as ProductMetadataType } from "./modules/shop/products/types";
import type {
  MediaMetadata as MediaMetadataType,
  MediaRendition as MediaRenditionType,
} from "./modules/media/types";
import type { SavedComponents } from "./puck/config";
import type { RobotsConfig as RobotsConfigType } from "./shared/lib/robots";

export type TiptapContent = HTMLContent | JSONContent | JSONContent[] | null;

declare global {
  namespace PrismaJson {
    type TipTapBodyData = TiptapContent;
    type PuckData = Data<SavedComponents>;
    type SubmissionData = Record<string, unknown>;
    type FormFields = any;
    type FormContentState = FormRootInstance;
    type ProductMetadata = ProductMetadataType | null | undefined;
    type MediaMetadata = MediaMetadataType | null | undefined;
    type MediaRenditions = MediaRenditionType[] | null | undefined;
    type WidgetMetadata = any;
    type Scripts = SettingsScripts[] | null | undefined;
    type Robots = RobotsConfigType | null | undefined;
    type DashboardWidgets = DashboardWidgetsType;
    type IntegrationConfig = Record<string, unknown>;
  }
}

/**
 * @public
 */

export interface MetadataImage {
  key: string;
  url: string;
  width: number;
  height: number;
  format: string;
}

export interface OpenGraphImages {
  url: string;
  alt?: string;
  width?: string;
  height?: string;
}

export interface OpenGraphArticle {
  publishedTime: string;
  modifiedTime: string;
  expirationTime: string;
  author: string;
  section?: string;
  tags: string[];
}

export interface OpenGraph {
  url?: string;
  type?: string;
  title?: string;
  image?: string;
  images?: OpenGraphImages[];
  description?: string;
  locale?: string;
  siteName?: string;
  article?: OpenGraphArticle;
}

export interface BaseSeoProps {
  children: ReactNode;
  language?: string;
  title?: string;
  noindex?: boolean;
  nofollow?: boolean;
  image?: string;
  url?: string;
  description?: string;
  pathname?: string;
  openGraph?: OpenGraph;
  twitterUsername?: string;
}

/**
 * Product types
 */

export type Gallery = {
  sort: number;
  media: {
    id: string;
    url: string;
    altText: string | null;
  };
};

/**
 * Widget types
 */

export enum WidgetPostType {
  ALL = "ALL",
  SPECIFIC = "SPECIFIC",
  POPULAR = "POPULAR",
  LATEST = "LATEST",
  CORRELATED = "CORRELATED",
}

export enum WidgetCategoryType {
  ALL = "ALL",
}

export enum WidgetPostCategoryFilter {
  ALL = "ALL",
  CURRENT = "CURRENT",
  SPECIFIC = "SPECIFIC",
}

export enum WidgetProductType {
  ALL = "ALL",
  SPECIFIC = "SPECIFIC",
}

export enum WidgetProductPopActionType {
  GO_TO_PRODUCT = "GO_TO_PRODUCT",
  FILL_FORM = "FILL_FORM",
}

export type WidgetProductPopMetadata = {
  label: string;
  type: WidgetType;
  autoOpenDelay: number;
  actionType: WidgetProductPopActionType;
  productRootId: null | string;
};

export type WidgetSearchMetadata = {
  label: string;
  type: WidgetType;
  isDynamic: boolean;
};

export type WidgetPostMetadataPosts = {
  rootId: string;
  sort: number;
};

export type WidgetPostMetadata = {
  label: string;
  type: WidgetType;
  postType: WidgetPostType;
  posts: WidgetPostMetadataPosts[];
  categoryFilter: WidgetPostCategoryFilter;
  categories: string[];
  limit: number;
};

export type WidgetCategoryMetadata = {
  label: string;
  type: WidgetType;
  categoryType: WidgetCategoryType;
  limit: number;
};

export type WidgetProductMetadataProducts = {
  rootId: string;
  sort: number;
};

export type WidgetProductMetadata = {
  label: string;
  type: WidgetType;
  productType: WidgetProductType;
  products: WidgetProductMetadataProducts[];
  limit: number;
};

export type WidgetNewsletterMetadata = {
  label: string;
  type: WidgetType;
};

export type WidgetAuthorMetadata = {
  label: string;
  type: WidgetType;
};

export type WidgetTagMetadata = {
  label: string;
  type: WidgetType;
};

export type WidgetSocialMetadataSocial = {
  key: SocialKey;
  isVisible: boolean;
  sort: number;
};

export type WidgetSocialMetadata = {
  label: string;
  type: WidgetType;
  socials: WidgetSocialMetadataSocial[];
};

/**
 * Script types
 */

export enum ScriptStrategy {
  beforeInteractive = "beforeInteractive",
  afterInteractive = "afterInteractive",
  lazyOnLoad = "lazyOnload",
  worker = "worker",
}

export const SELECTABLE_SCRIPT_STRATEGIES = [
  ScriptStrategy.afterInteractive,
  ScriptStrategy.lazyOnLoad,
  ScriptStrategy.worker,
] as const;

export const resolveScriptStrategy = (
  strategy: ScriptStrategy | undefined,
): ScriptStrategy | undefined =>
  strategy === ScriptStrategy.beforeInteractive
    ? ScriptStrategy.afterInteractive
    : strategy;

export type SettingsScripts = {
  name?: string;
  src?: string;
  strategy?: ScriptStrategy;
  content?: string;
  enabled?: boolean;
};

/**
 * Settings types
 */

export type SettingsWithScriptsAndSocials = Settings & {
  seo: Seo | null;
  socials: SocialChannel[];
  siteShopUrl: string;
};
