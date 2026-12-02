"use client";

import { MEDIA_PATH_PREFIX } from "./image-ladder.mjs";
import {
  MEDIA_MANIFEST_PARAM,
  decodeMediaManifest,
  stripMediaManifest,
  type MediaManifestRendition,
} from "./manifest";
import { parseSrc, serializeSrc } from "./url";

export interface MediaImageLoaderProps {
  src: string;
  width: number;
  quality?: number | string;
}

function isPassthrough(src: string): boolean {
  return (
    src.length === 0 ||
    src.startsWith("data:") ||
    src.startsWith("blob:") ||
    src.startsWith("#") ||
    /\.svg(?:[?#]|$)/i.test(src)
  );
}

/**
 * The loader recognises the canonical address shape, never a hostname or a
 * provider. Addresses on this Installation are relative; an absolute address is
 * somebody else's and is passed through untouched. The own-host check lives on
 * the server, where the Installation's canonical URL is known.
 */
function isManaged(url: URL, absolute: boolean): boolean {
  if (absolute) return false;

  return url.pathname.startsWith(`${MEDIA_PATH_PREFIX}/`);
}

function pickRendition(
  renditions: MediaManifestRendition[],
  width: number,
): MediaManifestRendition | null {
  const fitting = renditions.filter(
    (rendition) => rendition.width <= width,
  );

  if (fitting.length === 0) return null;

  const bestWidth = Math.max(...fitting.map((rendition) => rendition.width));
  const atWidth = fitting.filter((rendition) => rendition.width === bestWidth);

  return (
    atWidth.find((rendition) => rendition.format === "avif") ??
    atWidth.find((rendition) => rendition.format === "webp") ??
    atWidth[0] ??
    null
  );
}

/**
 * Pure resolution of a `next/image` source. It never performs I/O: a Media
 * without a rendition manifest resolves to its original URL.
 */
export function resolveMediaImageSource(src: string, width: number): string {
  if (isPassthrough(src)) return src;

  const { url, absolute } = parseSrc(src);
  const manifest = decodeMediaManifest(
    url.searchParams.get(MEDIA_MANIFEST_PARAM),
  );

  if (!isManaged(url, absolute)) return src;

  const originalUrl = stripMediaManifest(serializeSrc(url, absolute));

  if (!manifest || manifest.archived) return originalUrl;

  const rendition = pickRendition(manifest.renditions, width);
  if (!rendition) return originalUrl;

  return rendition.url;
}

export default function mediaImageLoader({
  src,
  width,
}: MediaImageLoaderProps): string {
  return resolveMediaImageSource(src, width);
}
