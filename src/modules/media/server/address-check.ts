import "server-only";

import type { Prisma } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { storedFilePath } from "@/modules/media/lib/file-path";

/**
 * One request to one canonical address. Injecting it lets a test answer
 * through the delivery route itself instead of opening a socket.
 */
export type AddressCheckRequest = (
  url: URL,
  init?: RequestInit,
) => Promise<Response>;

export interface AddressCheckOptions {
  /** The Installation's origin; defaults to `NEXT_PUBLIC_APP_URL`. */
  origin?: string;
  /** Transport used for every address; defaults to `fetch`. */
  request?: AddressCheckRequest;
  /** Limit the walk to specific stored files. Used by tests. */
  storedFileIds?: string[];
}

export interface AddressCheckFailure {
  /** The stored file's id. */
  id: string;
  /** The canonical address that was requested. */
  address: string;
  /** The status that answered, or `null` when no response arrived. */
  status: number | null;
}

export interface MediaAddressCheckReport {
  /** The origin every address was requested on. */
  origin: string;
  /** Stored-file records walked. */
  files: number;
  /** Addresses that answered with a status below 400. */
  succeeded: number;
  /** Addresses that answered 400 or above, or did not answer at all. */
  failed: number;
  /** The first failure in stored-file id order, or null when every file answered. */
  firstFailure: AddressCheckFailure | null;
}

const addressCheckFileSelect = {
  id: true,
  key: true,
  kind: true,
} satisfies Prisma.StoredFileSelect;

/** One hung address must not hold a pre-purge gate open. */
const REQUEST_TIMEOUT_MS = 10_000;

function originOf(value: string): string {
  // Compose immediately so a malformed origin fails the run before any file is
  // walked, rather than turning every file into the same failure.
  return new URL(value).origin;
}

function configuredOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (!configured) {
    throw new Error(
      "NEXT_PUBLIC_APP_URL is required to check delivery addresses",
    );
  }

  return configured;
}

/**
 * Walks every stored-file record and requests its canonical address, the one
 * a visitor's browser asks for. A success is any status below 400: a local file
 * answers 200 with its bytes and a remote record answers 302 to the address it
 * recorded, and both mean the delivery path knows the file. The hop is not
 * followed, because the command proves this Installation's addresses and a
 * provider read is the audit's job.
 *
 * The walk is read-only, one file at a time and in stored-file id order, so a
 * report is deterministic and the first failure is the first one an operator
 * would find in the record. A file whose object is missing answers 404 and is
 * counted as a failure; a request that throws or times out is a failure with
 * no status rather than an aborted run.
 */
export async function checkMediaAddresses({
  origin,
  request = fetch,
  storedFileIds,
}: AddressCheckOptions = {}): Promise<MediaAddressCheckReport> {
  const base = originOf(origin ?? configuredOrigin());

  const files = await db.storedFile.findMany({
    where: storedFileIds ? { id: { in: storedFileIds } } : undefined,
    select: addressCheckFileSelect,
    orderBy: { id: "asc" },
  });

  const failures: AddressCheckFailure[] = [];

  for (const file of files) {
    const address = storedFilePath(file.kind, file.key);
    let status: number | null = null;

    try {
      const response = await request(new URL(address, base), {
        method: "HEAD",
        redirect: "manual",
        headers: { "cache-control": "no-store" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      status = response.status;
    } catch {
      status = null;
    }

    if (status === null || status >= 400) {
      failures.push({ id: file.id, address, status });
    }
  }

  return {
    origin: base,
    files: files.length,
    succeeded: files.length - failures.length,
    failed: failures.length,
    firstFailure: failures[0] ?? null,
  };
}

/**
 * The process exit code for a finished address check: any address that did not
 * answer below 400 fails the command, so it can gate the purge, a restore or a
 * delivery change.
 */
export function addressCheckExitCode(
  report: Pick<MediaAddressCheckReport, "failed">,
): number {
  return report.failed > 0 ? 1 : 0;
}

/**
 * The operator-facing lines for one address check. The origin says which site
 * answered; the first failure names the stored file, the canonical address and
 * the status that answered it, with `no-response` when none did.
 */
export function formatAddressCheckReport(
  report: MediaAddressCheckReport,
): string[] {
  const failure = report.firstFailure;

  return [
    `origin: ${report.origin}`,
    `files: ${report.files}`,
    `succeeded: ${report.succeeded}`,
    `failed: ${report.failed}`,
    failure
      ? `first failure: ${failure.id} ${failure.address} status=${failure.status ?? "no-response"}`
      : "first failure: none",
  ];
}
