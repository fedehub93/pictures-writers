import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Public sign-up is closed: Better Auth's `signUpEmail` endpoint exists, but
 * the database hook that admits a user creation only lets through the two
 * server-side flows that are allowed to create one.
 *
 * The flag lives in `AsyncLocalStorage` rather than in the request, so a
 * caller cannot set it with a header. Accepting an invitation and the first
 * run wrap their `auth.api.signUpEmail` call in `withTrustedUserCreation`;
 * every other call — including a direct POST to `/api/auth/sign-up/email` —
 * runs without the flag and is refused by the hook in both auth
 * configurations.
 */
const trustedUserCreation = new AsyncLocalStorage<true>();

export const withTrustedUserCreation = <T>(create: () => Promise<T>): Promise<T> =>
  trustedUserCreation.run(true, create);

export const isTrustedUserCreation = (): boolean =>
  trustedUserCreation.getStore() === true;
