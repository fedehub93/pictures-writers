/**
 * Author name helpers shared by the public post presentation.
 *
 * Kept free of database imports (unlike `@/data/user`, which also exposes the
 * User queries) so a Puck block that renders a post card can be imported by
 * the client-side editor without pulling Prisma into the browser graph.
 */

export type PostAuthorName = {
  firstName: string | null;
  lastName: string | null;
};

/** The byline string used by every public post surface. */
export function getAuthorsString(authors: PostAuthorName[]): string {
  return authors.map((a) => `${a.firstName} ${a.lastName}`).join(", ");
}
