import { NextResponse } from "next/server";

import {
  findDeliveryFile,
  type DeliveryFile,
} from "@/modules/media/server/media-delivery";
import {
  isSafeStorageKey,
  streamLocalObject,
} from "@/modules/media/server/file-response";

function contentTypeForKey(key: string, file: DeliveryFile): string {
  if (key.endsWith("/original")) {
    return file.contentType ?? "application/octet-stream";
  }

  const extension = key.split(".").pop()?.toLowerCase();
  switch (extension) {
    case "avif":
      return "image/avif";
    case "webp":
      return "image/webp";
    default:
      return file.contentType ?? "application/octet-stream";
  }
}

async function handleMediaRequest(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path: segments } = await params;
  const key = segments.join("/");

  if (!isSafeStorageKey(key)) {
    return new NextResponse(null, { status: 404 });
  }

  const file = await findDeliveryFile(key);

  if (!file || file.driver !== "local") {
    return new NextResponse(null, { status: 404 });
  }

  return streamLocalObject({
    key,
    req,
    contentType: contentTypeForKey(key, file),
  });
}

export async function GET(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  return handleMediaRequest(req, context);
}

export async function HEAD(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  return handleMediaRequest(req, context);
}
