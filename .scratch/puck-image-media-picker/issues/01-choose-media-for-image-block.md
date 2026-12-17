# 01: Choose an existing Media for the Image block from an image-only picker

**What to build:** An author selecting an Image block sees a preview of the current picture (or the placeholder) and a primary **Choose from Media** / **Change image** action. It opens the existing Media picker restricted to images, with a controlled search, accessible selectable cards, clear loading/empty/error states and the existing Load More. Choosing a Media stores its canonical delivery address, its optional width/height/blur snapshot from metadata and fills Alt text only when the field is empty. **Use URL** remains as a secondary path for external addresses, with a **Remove** action that clears the image and snapshot; manual URL edits also clear the stale snapshot. The existing Alt text, Link, Object fit and Loading controls remain.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] The media listing supports an optional Media type filter validated against the existing Media type enum, applied before pagination so only images are returned and `total`/`totalPages` describe the filtered result; requests without the filter behave exactly as before.
- [x] The shared Media picker accepts an optional restriction through the existing modal data contract and passes it to the listing query; callers that do not pass it keep their current listing; the Image block opens the picker restricted to images.
- [x] The picker keeps its existing chrome and Load More but its search input is controlled, its Media cards are real selectable controls with accessible names and keyboard activation, and loading, empty and error states are explicit instead of rendering blank cards.
- [x] `ImageProps` gains optional `width`, `height` and `blurDataURL` snapshot fields; no Media id, schema change, migration or delivery contract change is introduced.
- [x] Selecting a Media writes `src` (canonical delivery URL with its manifest token), writes `width`/`height`/`blurDataURL` only when the Media metadata provides them, and fills `alt` from the Media's alt text only when the current Alt field is empty.
- [x] Choosing another Media replaces the snapshot and clears fields the new Media lacks; editing the URL by hand or choosing Use URL clears the snapshot; Remove clears `src` and the snapshot; reset affordances behave consistently with the existing fields.
- [x] The Image field shows the preview (or placeholder), primary Choose/Change from Media, secondary Use URL disclosure with the URL input, Remove, and still exposes Alt text, Link, Object fit and Loading; copy follows the panel's sentence-case convention and affected panel-copy expectations are updated.
- [x] Tests cover the server listing filter (filtered and unfiltered totals/pages), the picker component (option passed to query, controlled search, card selection callback and close, accessible controls, loading/empty/error), and the Image field in happy-dom (selection writes src/metadata/alt only when empty, stale clearing, manual URL clearing, Remove, reset).
- [x] A browser probe verifies choosing an existing Media in the builder updates the preview and field values and that the picker lists only images; `npm run lint`, `npm run typecheck`, `npm run test:puck` then the full test suite and `npm run build:agent` pass.
- [x] No Prisma schema, migration, upload API or delivery route change is introduced; existing Image documents without snapshot fields render unchanged.

## Notes

- Out of scope: direct upload inside the picker (ticket 02), responsive `next/image` rendering and the `sizes` helper (ticket 03), media usage guards or storage of `mediaId`, folder browsing, multi-select, cropping and alt/name editing inside the picker.
- The snapshot fields are derived from Media metadata at pick time; they are written to the document so ticket 03 can render responsively without a lookup. The plain image render path is unchanged in this ticket.
- The picker is mounted globally in the admin modal provider, so the Image field opens it through the existing modal store. Media picker callers (post/product covers, rich-text editor, settings logo) must keep receiving the same Media shape and callback behaviour.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-17 — code `3f5650de`** (`feat(puck): choose a Media for the Image block`).

Implemented ticket 01: optional `type` filter on `media.getMany` validated with `z.enum(MediaType)` and applied before paging/counting in both the Prisma filter and the raw name-order block; shared `SelectMediaModal` accepts `{ mediaType }` through the existing modal data, passes it to `useMediaInfiniteQuery`, keeps a controlled search, renders native-button cards with accessible names, explicit loading/empty/error states and Load More; `ImageProps` gains optional `width`, `height` and `blurDataURL`; the Image field shows the preview or placeholder, Choose from Media/Change image, Use URL disclosure, Remove and the existing Alt text, Link, Object fit and Loading controls, writes the Media URL and snapshot metadata, fills Alt only when empty, and clears the snapshot on re-pick, manual URL edits, Use URL, Remove and reset. Updated `docs/media.md` for the type filter and `panel-copy.test.tsx` for the Image label.

Verification: `npm run lint` 0 errors; `npm run typecheck` clean; `npm run test:puck` 83 files / 965 tests passed; `npm run test:run` 360 files / 3367 tests passed; `npm run build:agent` succeeded; `npm run check:doc-citations` 109 docs / 0 broken. Browser probe against the agent database (`builder-probe.mjs --server`, with a temporary probe Image block plus one image Media and one file Media, fixtures removed and the page reseeded afterwards): Choose from Media opened the image-only picker, which listed only `Select Probe lake` (the file Media was absent); selecting it closed the dialog and updated the panel preview, Alt text field and canvas block image to `/media/default/probe-picker-image/1/original?mt=…` with no page errors.
