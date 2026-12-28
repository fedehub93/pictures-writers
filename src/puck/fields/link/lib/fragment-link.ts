/**
 * A link whose href starts with `#` only names a fragment of the current
 * document, so it never needs a client-side route navigation.
 *
 * `next/link` intercepts the click and routes it through the App Router,
 * which tracks the hash already in the URL: a second click to that same hash
 * is not treated as a hash-only change and does not scroll again
 * (vercel/next.js#88986). A native anchor lets the browser repeat the
 * fragment navigation on every click, as the HTML standard requires.
 */
export function isFragmentOnlyHref(href: string): boolean {
  return href.startsWith("#");
}

type DocumentLocation = Pick<
  Location,
  "href" | "origin" | "pathname" | "search" | "hash"
>;

function decodeFragment(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    // A malformed percent escape is still a valid raw identifier; browsers do
    // not abort the fragment navigation for it.
    return hash.slice(1);
  }
}

/**
 * The decoded fragment of a link that resolves to the exact address already
 * loaded: same origin, path, query and hash. That is the repeat click a native
 * anchor still scrolls to, while the Next router treats it as a same-URL
 * navigation and does not scroll.
 *
 * Any other fragment change stays with `next/link`, whose hash-only navigation
 * already pushes history, updates `:target` and scrolls.
 */
export function getRepeatedFragment(
  href: string,
  location: DocumentLocation,
): string | undefined {
  const target = new URL(href, location.href);

  if (
    target.origin !== location.origin ||
    target.pathname !== location.pathname ||
    target.search !== location.search ||
    target.hash.length <= 1 ||
    target.hash !== location.hash
  ) {
    return undefined;
  }

  return decodeFragment(target.hash);
}

/**
 * Bring a fragment target into view with the same scroll rules a native
 * fragment navigation uses.
 */
export function scrollToFragment(fragment: string): void {
  const element =
    document.getElementById(fragment) ??
    document.getElementsByName(fragment)[0] ??
    null;

  element?.scrollIntoView();
}
