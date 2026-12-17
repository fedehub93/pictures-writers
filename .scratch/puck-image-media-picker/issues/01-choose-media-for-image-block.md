# 01: Choose an existing Media for the Image block from an image-only picker

**What to build:** An author selecting an Image block sees a preview of the current picture (or the placeholder) and a primary **Choose from Media** / **Change image** action. It opens the existing Media picker restricted to images, with a controlled search, accessible selectable cards, clear loading/empty/error states and the existing Load More. Choosing a Media stores its canonical delivery address, its optional width/height/blur snapshot from metadata and fills Alt text only when the field is empty. **Use URL** remains as a secondary path for external addresses, with a **Remove** action that clears the image and snapshot; manual URL edits also clear the stale snapshot. The existing Alt text, Link, Object fit and Loading controls remain.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The media listing supports an optional Media type filter validated against the existing Media type enum, applied before pagination so only images are returned and `total`/`totalPages` describe the filtered result; requests without the filter behave exactly as before.
- [ ] The shared Media picker accepts an optional restriction through the existing modal data contract and passes it to the listing query; callers that do not pass it keep their current listing; the Image block opens the picker restricted to images.
- [ ] The picker keeps its existing chrome and Load More but its search input is controlled, its Media cards are real selectable controls with accessible names and keyboard activation, and loading, empty and error states are explicit instead of rendering blank cards.
- [ ] `ImageProps` gains optional `width`, `height` and `blurDataURL` snapshot fields; no Media id, schema change, migration or delivery contract change is introduced.
- [ ] Selecting a Media writes `src` (canonical delivery URL with its manifest token), writes `width`/`height`/`blurDataURL` only when the Media metadata provides them, and fills `alt` from the Media's alt text only when the current Alt field is empty.
- [ ] Choosing another Media replaces the snapshot and clears fields the new Media lacks; editing the URL by hand or choosing Use URL clears the snapshot; Remove clears `src` and the snapshot; reset affordances behave consistently with the existing fields.
- [ ] The Image field shows the preview (or placeholder), primary Choose/Change from Media, secondary Use URL disclosure with the URL input, Remove, and still exposes Alt text, Link, Object fit and Loading; copy follows the panel's sentence-case convention and affected panel-copy expectations are updated.
- [ ] Tests cover the server listing filter (filtered and unfiltered totals/pages), the picker component (option passed to query, controlled search, card selection callback and close, accessible controls, loading/empty/error), and the Image field in happy-dom (selection writes src/metadata/alt only when empty, stale clearing, manual URL clearing, Remove, reset).
- [ ] A browser probe verifies choosing an existing Media in the builder updates the preview and field values and that the picker lists only images; `npm run lint`, `npm run typecheck`, `npm run test:puck` then the full test suite and `npm run build:agent` pass.
- [ ] No Prisma schema, migration, upload API or delivery route change is introduced; existing Image documents without snapshot fields render unchanged.

## Notes

- Out of scope: direct upload inside the picker (ticket 02), responsive `next/image` rendering and the `sizes` helper (ticket 03), media usage guards or storage of `mediaId`, folder browsing, multi-select, cropping and alt/name editing inside the picker.
- The snapshot fields are derived from Media metadata at pick time; they are written to the document so ticket 03 can render responsively without a lookup. The plain image render path is unchanged in this ticket.
- The picker is mounted globally in the admin modal provider, so the Image field opens it through the existing modal store. Media picker callers (post/product covers, rich-text editor, settings logo) must keep receiving the same Media shape and callback behaviour.
- Close the ticket following the local issue-tracker protocol after verification.
