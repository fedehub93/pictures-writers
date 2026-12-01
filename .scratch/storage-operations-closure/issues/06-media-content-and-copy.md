# 06: Media content and copy corrections

**What to build:** An alt-text change reaches published content without waiting for a cache, and the picker calls a Media a Media.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Changing a Media's alt text revalidates the content that uses it, through the path every other content update uses.
- [x] A test at the media service seam asserts the content revalidation call on an alt-text update.
- [x] The picker and the copy in its surface say Media; no "asset" remains there.
- [x] In the agent environment, published output reflects the new alt text immediately after the edit.

## Comments

**2026-12-01** - Closed by `bb5ea372`.

The identity edit moved out of the `media.update` mutation into `updateMedia` in
`src/modules/media/server/media-service.ts`. It compares the stored alt text with the
incoming one and, only when that changes, calls `revalidateContent("all")` — the same
shared path posts, pages, products, settings and the re-home already use. A Media can be
embedded on any surface, so the whole site is invalidated. An edit that sends no alt text
keeps the stored one instead of writing `null`, and a rename invalidates nothing.

The picker is now the Media picker throughout: `select-media-modal.tsx` /
`SelectMediaModal`, modal type `selectMedia`, title "Select a Media", "Search Media",
"Loading Media...". The two buttons that open it read "Select Media", and the upload
dialog it opens reads "Create new Media", "Media Type", "Select media type",
"Enter Media name" and "existing Media". The sibling modal keys lost the synonym too
(`createMedia`, `editMedia`, `replaceMedia`). The folder-refusal copy says "keeps the
library organized". No "asset" string remains outside the legacy `/assets/<key>` URL
grammar. The stale "asset picker" phrase left `GLOSSARY.md` and `docs/media.md`, and the
two known-debt bullets this ticket closes were removed from `docs/media.md`.

Verification, on the final commit:

- `npx vitest run media-service media-router`: 56 tests passed, including the new
  alt-text revalidation, rename-invalidates-nothing and omitted-alt-text cases.
- `npm test`: 309 files, 2815 tests passed.
- `npm run lint`: 0 errors (250 pre-existing warnings). `npm run typecheck`: clean.
- `npm run check:doc-citations`: 98 docs, 0 broken citations.
- `npm run build:agent` succeeded, then `next start` against `.env.agent`. A probe Media
  was attached as the probe post's cover, `/blog/` (prerendered, 24h ISR) served
  `alt="Probe cover before"`, a `media.update` call changed the alt text, and the next
  request served `alt="Probe cover after"` with the old value gone. The probe Media,
  scripts and server were removed afterwards.

Two observations from the probe, neither caused by this change:

- `/blog/probe-post/` is captured by `blog/[slug]`, which redirects a non-category,
  non-tag, non-numeric slug to `/blog`, so the probe post's cover renders on the listing
  rather than on a post page. The listing is the published surface that carries it.
- The first request to that redirecting route after any root-layout revalidation answers
  `404` once and then serves normally. A plain `PATCH /api/settings` reproduced it, so it
  predates this ticket and is not part of its scope.
