import "server-only";

import { decryptSecret, encryptSecret } from "@/shared/lib/secrets-encryption";

import type { IntegrationSecretsUpdate } from "./types";

/**
 * Encrypt a provider secrets object for storage on an Integration row.
 * Undefined values are omitted so the stored JSON only contains configured
 * secrets.
 */
export function encryptIntegrationSecrets(
  secrets: Record<string, string | undefined>,
): string {
  const defined: Record<string, string> = {};
  for (const [key, value] of Object.entries(secrets)) {
    if (value !== undefined) {
      defined[key] = value;
    }
  }
  return encryptSecret(JSON.stringify(defined), "primary");
}

/**
 * Decrypt the secrets object stored on an Integration row.
 *
 * Throws explicitly for malformed ciphertext; it never returns the raw
 * ciphertext as plaintext.
 */
export function decryptIntegrationSecrets(encrypted: string): Record<string, string> {
  const decrypted = decryptSecret(encrypted);
  return JSON.parse(decrypted) as Record<string, string>;
}

/**
 * Drop empty values from a decrypted secrets object. Keeping the filter in one
 * place makes "present" mean the same thing to the resolver, the admin
 * projection and the public readiness read.
 */
export function presentIntegrationSecrets(
  secrets: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(secrets).filter(([, value]) => value.length > 0),
  );
}

/**
 * Name the non-empty secrets stored on an Integration row without exposing
 * their values. Used by the public readiness read, which must know that a
 * required credential is present but never needs the credential itself.
 */
export function readIntegrationSecretKeys(encrypted: string): string[] {
  try {
    return Object.keys(
      presentIntegrationSecrets(decryptIntegrationSecrets(encrypted)),
    );
  } catch {
    return [];
  }
}

/**
 * Apply an update payload to the current secrets object with explicit
 * semantics:
 * - absent or blank field → keep current value
 * - null → remove the secret
 * - non-empty string → replace the secret
 */
export function applySecretsUpdate<T extends Record<string, string | undefined>>(
  current: T,
  update: IntegrationSecretsUpdate<T>,
): T {
  const result = { ...current } as Record<string, string | undefined>;

  for (const [key, value] of Object.entries(update)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (value === null) {
      delete result[key];
    } else {
      result[key] = value;
    }
  }

  return result as T;
}
