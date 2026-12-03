import { MEDIA_PATH_PREFIX } from "./image-ladder.mjs";

export interface ParsedSrc {
  url: URL;
  absolute: boolean;
}

export function parseSrc(src: string): ParsedSrc {
  try {
    return { url: new URL(src), absolute: true };
  } catch {
    return { url: new URL(src, "http://media.local"), absolute: false };
  }
}

export function serializeSrc(url: URL, absolute: boolean): string {
  if (absolute) return url.toString();

  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Only browser-fetchable rendition URLs are allowed into an `<img src>`. The
 * token that carries them is client input, so reject data/blob/javascript
 * schemes instead of trusting it.
 */
export function isSafeRenditionUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * The storage key an address names. Every stored file is addressed through the
 * canonical `/media/<key>` shape; an address in another shape is not one of the
 * Installation's files.
 */
export function storageKeyFromMediaUrl(src: string): string | null {
  const { url } = parseSrc(src);

  if (url.pathname.startsWith(MEDIA_PATH_PREFIX + "/")) {
    return safeDecode(url.pathname.slice(MEDIA_PATH_PREFIX.length + 1));
  }

  return null;
}
