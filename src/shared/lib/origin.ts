/**
 * The origin a site is served on, normalized the way `Settings.siteUrl` stores
 * it: bare, no trailing slash, no path, no query, no credentials. `null` for
 * anything that is not an http(s) origin.
 */
export function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;

    return url.origin;
  } catch {
    return null;
  }
}
