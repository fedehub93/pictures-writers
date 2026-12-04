import { createAuthClient } from "better-auth/react";

// No baseURL: Better Auth defaults to `/api/auth` on the current origin, so
// the client follows whichever domain the browser is already on.
export const authClient = createAuthClient();
