import { NextResponse } from "next/server";

import {
  isSafeStorageKey,
  streamLocalObject,
} from "@/modules/media/server/file-response";
import { findOwnedDeliveryFile } from "@/modules/media/server/media-delivery";

/**
 * Delivery for every stored file that is not a library Media: email and form
 * attachments, and user avatars. The address is always on the Installation's
 * own domain, and today every stored file is on local disk.
 */
async function handleFileRequest(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path: segments } = await params;
  const key = segments.join("/");

  if (!isSafeStorageKey(key)) {
    return new NextResponse(null, { status: 404 });
  }

  const file = await findOwnedDeliveryFile(key);

  if (!file || file.driver !== "local") {
    return new NextResponse(null, { status: 404 });
  }

  return streamLocalObject({
    key,
    req,
    contentType: file.contentType ?? "application/octet-stream",
  });
}

export async function GET(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  return handleFileRequest(req, context);
}

export async function HEAD(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  return handleFileRequest(req, context);
}
