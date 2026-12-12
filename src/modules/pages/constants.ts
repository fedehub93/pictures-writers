export const INITIAL_PUCK_DATA = { root: {}, content: [] }

/**
 * The internal slug and editorial title of the Page served at `/`. The slug is
 * written by Bootstrap and the "set as Home" action, never edited by hand, and
 * the normal page route refuses to serve it (ADR-0052).
 */
export const HOME_PAGE_SLUG = "home";
export const HOME_PAGE_TITLE = "Home";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;
export const MIN_PAGE_SIZE = 1;
