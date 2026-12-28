# 0052 — The Home is a Page referenced by the Installation settings

**Status**: accepted

**Date**: 2026-12-11

**Refines**: [0011](./0011-root-plus-version-for-page.md) — a Home is an
ordinary `PageRoot` + `PageVersion`, not a new content model.

**Related**: [0037](./0037-site-regions-as-versioned-entities.md) (versioned
global content), [0050](./0050-first-run-is-a-guarded-one-time-bootstrap.md)
(the first run creates the starter Home).

## Context

The public Home was a stack of hard-coded React sections: hero copy, service
cards, latest posts, reviews and the contact form all lived in source. A new
Installation therefore inherited the first customer's content, imagery and
brand, and the brand-removal work could not delete those sections without
leaving `/` broken.

The page builder already renders published Pages at their slug, with the
`PageRoot` + `PageVersion` lifecycle, drafting, publishing, Smart links, forms,
SEO and on-demand revalidation. What was missing was the concept of a Home: one
of those Pages served at `/` instead of at its own slug, chosen by the
Installation.

## Decision

The Home is a normal Page, referenced from the Installation settings.

- `Settings.homePageId` is a **nullable** foreign key to `PageRoot`. `NULL`
  means the Installation has not adopted an editorial Home yet; this is the
  state of every existing Installation until an administrator assigns one.
- The reference is **unique**, so a Page can be at most one Installation's
  Home, and it is `onDelete: Restrict`: the database refuses to delete the Page
  while it is the front page. The server additionally refuses to unpublish it
  and mirrors both protections in the interface; those rules belong to the
  Home lifecycle, not to the reference itself.
- `/` resolves `homePageId` to the root's **live** version and renders its
  Puck document. A null reference or a missing live version is a fallback
  state, never a 404: `/` renders the empty document — the header and footer
  regions with no content (the legacy Home component held this seam until the
  brand-removal ticket deleted it; see the revision in Consequences).
- The internal slug of the Home is `home` and is treated as read-only. The
  normal page route excludes the root that is the Home, so its slug is never a
  second public URL.
- A fresh Installation gets a neutral, already-published Home from the first
  run: a heading and a text block, no brand, imagery or dynamic collections,
  created and assigned in the same transaction as the administrator and the
  Installation identity.

The reference lives on `Settings` rather than on the Page because "being the
front page" is the Installation's decision about a Page, not a property of the
Page itself. The schema can support moving the reference later; this change
only introduces the reference and the read path.

## Alternatives considered

### A reserved `home` slug

Make `/` read the `PageRoot` whose slug is `home`, with no settings column.
Rejected:

- It carries no state for "the Installation has no editorial Home yet", which
  is exactly the state the first Installation needs during the migration
  period.
- The slug is an editorial value; every page edit and rename would have to
  protect a magic string, and an installation that already owned a page named
  `home` would be silently promoted to the front page.
- There is no safe way to move the role to another Page without renaming
  content.

### A flag on `PageRoot`

Add `isHome` and enforce a partial unique index. Rejected:

- A boolean on a content object does not express "at most one per
  Installation"; the database would still need a unique index, and the Page
  model would start carrying installation-level configuration.
- Deleting the flagged Page would silently leave the Installation without a
  Home, with no statement of intent in the model.
- The role is a reference, not an attribute: the same Page can be duplicated,
  renamed or replaced without changing what "being the front page" means.

### A new Home model

A dedicated `Home` table with its own versions and Puck document. Rejected: it
would duplicate `PageRoot`, `PageVersion`, SEO, Smart links, form hydration,
publishing, draft preview and revalidation for a single page, and it would
split the editor's behaviour in two. The spec explicitly requires no new
content model.

## Consequences

- Deploying this change does not change the current Home of an existing
  Installation. The visible switch happens only when an administrator assigns
  the editorial Home after publishing and verifying it. This ordering is what
  lets the brand-removal work follow safely.
- Bootstrap's one-time guarantee still decides whether a Home is created: once
  an active administrator exists, the whole flow, Home included, is refused,
  so a retry cannot create a second Home or overwrite the assignment.
- Publishing the Home, assigning it and editing its draft follow the normal
  Page rules; the public front page keeps serving the live version until a new
  revision is published.
- The Home is one concept: this ticket gives the route and the published-Page
  prebuild a single rule, and the remaining public contract work (metadata,
  sitemap and Smart link resolution) reads the same reference rather than a
  reserved slug.
- **Revision (2026-12-28) - the fallback seam is the empty document.** The
  brand-removal ticket (installation-image, ticket 11) deleted the legacy Home
  component once the first Installation had a published, assigned and verified
  Home. A null reference or a missing live version now renders `/` as the
  empty Puck document — the header and footer regions and no content — still
  never a 404. The normal path out of that state is publishing a Home and
  assigning it; the emergency SQL unassign documented in the operations
  runbook (§7.12) leads here too.
- Replacing an already-assigned Home is deliberately out of scope. A later
  change can enable it by writing the reference again, with its own
  confirmation and revalidation rules.
