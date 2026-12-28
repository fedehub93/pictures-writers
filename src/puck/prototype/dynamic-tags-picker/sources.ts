/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * The mock dynamic-source registry the picker variants browse: the typed keys
 * ADR-0058 fixes (`{{ sourceKey }}` from a closed grammar), two sample posts,
 * and a miniature resolver with the ADR's fail-safe rule (an unrecognized key
 * renders as literal text).
 */

export type SourceKind = "text" | "image" | "url";
export type SourceGroup = "Post" | "Site";

export interface DynamicSource {
  /** The closed-registry key, as it appears inside `{{ }}`. */
  key: string;
  label: string;
  group: SourceGroup;
  kind: SourceKind;
  hint: string;
}

export interface SampleEntity {
  id: string;
  title: string;
  excerpt: string;
  author: string;
  date: string;
  url: string;
  cover: string;
}

const svg = (label: string, from: string, to: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><text x="32" y="196" font-family="sans-serif" font-size="42" font-weight="bold" fill="white">${label}</text></svg>`,
  )}`;

export const SITE_SETTINGS = {
  siteName: "Pictures Writers",
  contactEmail: "redazione@pictureswriters.test",
  siteUrl: "https://pictures-writers.test/",
  logo: svg("LOGO", "#1e293b", "#475569"),
};

export const SAMPLE_POSTS: SampleEntity[] = [
  {
    id: "post-1",
    title: "The Shining, thirty years later",
    excerpt: "A winter hotel, a haunted manuscript, and why we still read it.",
    author: "Federico",
    date: "Dec 12, 2026",
    url: "/blog/the-shining-thirty-years-later/",
    cover: svg("The Shining", "#7f1d1d", "#450a0a"),
  },
  {
    id: "post-2",
    title: "Writing with pictures first",
    excerpt: "Storyboarding a novel before writing a single line.",
    author: "Maya",
    date: "Nov 3, 2026",
    url: "/blog/writing-with-pictures-first/",
    cover: svg("Pictures First", "#1e3a8a", "#312e81"),
  },
];

export const DYNAMIC_SOURCES: DynamicSource[] = [
  { key: "post.title", label: "Title", group: "Post", kind: "text", hint: "The post's main title" },
  { key: "post.excerpt", label: "Excerpt", group: "Post", kind: "text", hint: "The post's summary" },
  { key: "post.author", label: "Author", group: "Post", kind: "text", hint: "First author, by name" },
  { key: "post.date", label: "Date", group: "Post", kind: "text", hint: "Publication date, localized" },
  { key: "post.cover", label: "Cover", group: "Post", kind: "image", hint: "The post's cover image" },
  { key: "post.url", label: "Post URL", group: "Post", kind: "url", hint: "This post's address" },
  { key: "settings.siteName", label: "Site name", group: "Site", kind: "text", hint: "From the site settings" },
  { key: "settings.contactEmail", label: "Contact email", group: "Site", kind: "text", hint: "From the site settings" },
  { key: "settings.logo", label: "Logo", group: "Site", kind: "image", hint: "The site logo, from settings" },
  { key: "settings.siteUrl", label: "Site URL", group: "Site", kind: "url", hint: "The site's home address" },
];

export function sourceByKey(key: string): DynamicSource | undefined {
  return DYNAMIC_SOURCES.find((source) => source.key === key);
}

export function sourcesByKind(kind: SourceKind): DynamicSource[] {
  return DYNAMIC_SOURCES.filter((source) => source.kind === kind);
}

/** The value a source resolves to for the current sample entity. */
export function sourceSample(key: string, entity: SampleEntity): string {
  switch (key) {
    case "post.title":
      return entity.title;
    case "post.excerpt":
      return entity.excerpt;
    case "post.author":
      return entity.author;
    case "post.date":
      return entity.date;
    case "post.cover":
      return entity.cover;
    case "post.url":
      return entity.url;
    case "settings.siteName":
      return SITE_SETTINGS.siteName;
    case "settings.contactEmail":
      return SITE_SETTINGS.contactEmail;
    case "settings.logo":
      return SITE_SETTINGS.logo;
    case "settings.siteUrl":
      return SITE_SETTINGS.siteUrl;
    default:
      return key;
  }
}

export const TOKEN_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Every key used in a raw stored string, recognized or not. */
export function tokensIn(raw: string): string[] {
  return Array.from(raw.matchAll(TOKEN_PATTERN)).map((match) => match[1]);
}

/** Keys that are not in the closed registry — they render as literal text. */
export function unknownTokensIn(raw: string): string[] {
  return tokensIn(raw).filter((key) => !sourceByKey(key));
}

/**
 * The ADR-0058 resolver in miniature: registered keys resolve against the
 * sample entity, everything else falls through as literal text.
 */
export function resolveText(raw: string, entity: SampleEntity): string {
  return raw.replace(TOKEN_PATTERN, (match, key: string) =>
    sourceByKey(key) ? sourceSample(key, entity) : match,
  );
}

/** Hardcoded stand-ins for the static Smart-link page options. */
export const MOCK_PAGES = [
  { id: "p-about", title: "About us", url: "/about/" },
  { id: "p-contact", title: "Contact", url: "/contact/" },
];

/** Hardcoded stand-ins for the media library, for the static image mode. */
export const MOCK_MEDIA = [
  { title: "Library photo", src: svg("Library", "#065f46", "#134e4a") },
  { title: "Desk photo", src: svg("Desk", "#7c2d12", "#78350f") },
  { title: "Notebook photo", src: svg("Notebook", "#4c1d95", "#312e81") },
];
