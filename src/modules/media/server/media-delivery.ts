import "server-only";

import type { Prisma } from "@/generated/prisma";
import { StoredFileKind } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import {
  storedFileLocationSelect,
} from "@/modules/media/lib/stored-file-location";

import { mediaKeyDirectory, parseMediaDeliveryKey } from "./media-key";
import { recordedStorageDriverName } from "./storage";

const deliveryMediaSelect = {
  revision: true,
  storedFile: { select: storedFileLocationSelect },
} satisfies Prisma.MediaSelect;

type DeliveryMediaRow = Prisma.MediaGetPayload<{
  select: typeof deliveryMediaSelect;
}>;

/**
 * Where the bytes of an attachment or avatar are. The prefix is the role, never
 * the driver.
 */
export interface OwnedDeliveryFile {
  driver: string;
  contentType: string | null;
}

/**
 * Where the bytes of a requested delivery key are. The stored-file record is
 * the answer for an original; a rendition shares its owner's record and prefix.
 */
export interface DeliveryFile {
  /** The driver that owns the bytes, with the removed-provider rule applied. */
  driver: string;
  /** The original's recorded content type; null for a rendition. */
  contentType: string | null;
  /** Whether the requested key is a rendition rather than the original. */
  rendition: boolean;
}

/**
 * Resolves the stored file a `/files/<key>` address names. Only the roles
 * served under that prefix answer: a Media key is a 404 here, just as an
 * attachment key is a 404 under `/media/`.
 */
export async function findOwnedDeliveryFile(
  key: string,
): Promise<OwnedDeliveryFile | null> {
  const record = await db.storedFile.findFirst({
    where: {
      key,
      kind: { in: [StoredFileKind.ATTACHMENT, StoredFileKind.AVATAR] },
    },
    select: storedFileLocationSelect,
  });

  if (!record) return null;

  return {
    driver: recordedStorageDriverName(record.driver),
    contentType: record.contentType,
  };
}

function locationOf(
  media: DeliveryMediaRow,
  role: "original" | "rendition",
): DeliveryFile | null {
  const record = media.storedFile;
  if (!record) return null;

  const rendition = role === "rendition";

  return {
    driver: recordedStorageDriverName(record.driver),
    contentType: rendition ? null : record.contentType,
    rendition,
  };
}

/**
 * Resolves the stored file a delivery key addresses.
 *
 * The stored-file record is looked up first, so the key and driver come from
 * one place. A rendition has no record of its own: its owner is resolved from
 * the parsed key and the requested key must sit under that Media's revision
 * prefix, which is how ownership is proved rather than trusted. A Media without
 * a record has no location to answer with, so it is a 404 rather than a guess.
 */
export async function findDeliveryFile(
  key: string,
): Promise<DeliveryFile | null> {
  const record = await db.storedFile.findFirst({
    where: { key, kind: StoredFileKind.MEDIA, mediaId: { not: null } },
    select: {
      ...storedFileLocationSelect,
      media: { select: deliveryMediaSelect },
    },
  });

  if (record?.media) {
    return locationOf(record.media, "original");
  }

  const parts = parseMediaDeliveryKey(key);
  if (!parts) return null;

  const owner = await db.media.findFirst({
    where: { id: parts.mediaId, revision: parts.revision },
    select: deliveryMediaSelect,
  });

  if (!owner) return null;

  const originalKey = owner.storedFile?.key;
  if (!originalKey) return null;

  const directory = mediaKeyDirectory(originalKey);
  return directory && key.startsWith(directory)
    ? locationOf(owner, "rendition")
    : null;
}
