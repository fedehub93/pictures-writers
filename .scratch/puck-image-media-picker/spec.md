---
Status: ready-for-agent
Type: spec
---

# Puck Image block: pick from Media and serve responsive images

## Problem Statement

An author building a page with the Image block can only paste a URL into a text
field. The Media library already exists, and every other image input in the
administration — post cover, product cover and gallery, the rich-text editor,
the Brand logo — opens the Media picker, but the Image block does not: there is
no preview of the image, no way to choose an existing Media, and no way to
upload one and use it without leaving the builder, opening the library, copying
the address and coming back.

Even when an author uses a Media address, the block renders a plain `<img>` that
requests the full original file at every viewport, ignoring the AVIF/WebP
renditions the media pipeline already generates. A picked image is therefore
heavier than the same image in a post card, gives no blur placeholder, has no
intrinsic dimensions (page layout shift) and cannot give the browser a
`fetchPriority` hint for a hero image.

There is also a known gap inside the existing picker: its upload action opens
the full Create Media modal in place of the picker, so the author loses the
selection and has to reopen the picker and find the file. Uploading a new image
and selecting it immediately is not possible today.

The Image block must keep accepting external URLs: an external image has no
Media record, no metadata and no renditions, and must continue to work without
being re-uploaded.

## Solution

The Image block's source control becomes media-first. The field shows a preview
of the current image, a primary **Choose from Media** (or **Change image**)
action that opens the existing Media picker filtered to images, and a secondary
**Use URL** path for external addresses. Choosing a Media stores its canonical
delivery address and its dimensions/blur snapshot; it fills Alt text from the
Media only when the field is empty. Clearing the image returns the placeholder.

The picker gains a direct upload path inside its own dialog: a button and
drag-and-drop accept image files, upload through the existing media upload
endpoint, and on success select the new Media immediately and close. A duplicate
file selects the existing Media; errors keep the picker open with the existing
error message. The same picker stays compatible with its current callers.

When an image has stored dimensions (a picked Media), the Image block renders
with the app's `next/image` loader and the existing rendition manifest, derives
a `sizes` hint from the block's Width, uses the stored blur placeholder and maps
Eager to `fetchPriority="high"`. Images without dimensions — external URLs and
Media whose metadata carries no size — keep rendering through the existing
plain `<img>` markup. Nothing changes in the content model or database: the
document still stores the source as a URL string.

## User Stories

1. As a backoffice editor, I want to see a preview of the Image block's current
   picture in the properties panel, so that I know what I am about to replace.
2. As a backoffice editor, I want a **Choose from Media** button as the primary
   action of the Image field, so that I can pick an existing library image
   without typing an address.
3. As a backoffice editor, I want the picker I already use for posts, products
   and the rich-text editor to open from the Image block, so that the flow feels
   consistent across the CMS.
4. As a backoffice editor, I want the picker opened from the Image block to show
   only image Media, so that I cannot accidentally choose a video, an audio file
   or a document as an image source.
5. As a backoffice editor, I want to search the library from the picker with a
   controlled search field, so that the result list always matches what I typed
   even after debounce.
6. As a backoffice editor, I want to load more results without losing the
   current selection context, so that I can reach older Media.
7. As a backoffice editor, I want clear loading and empty states in the picker,
   so that an empty search or an empty library does not look broken.
8. As a backoffice editor, I want each Media card in the picker to be a real
   selectable control with an accessible name and keyboard activation, so that
   I can pick an image without a mouse.
9. As a backoffice editor, I want to upload an image directly inside the picker
   dialog, so that I do not lose the picker and have to reopen it.
10. As a backoffice editor, I want to upload by choosing a file from a native
    picker that accepts images only, so that I cannot submit a non-image by
    mistake.
11. As a backoffice editor, I want to drag and drop an image file onto the
    picker, so that uploading is a single gesture.
12. As a backoffice editor, I want the uploaded image to be filed in My Drive
    with its file name derived from the upload, so that I can find it later in
    the library.
13. As a backoffice editor, I want a successful upload to select the new Media
    immediately and close the picker, so that the Image block is updated in one
    step.
14. As a backoffice editor, I want a duplicate upload to use the Media already in
    the library instead of failing, so that I do not end up with two copies of
    the same file.
15. As a backoffice editor, I want an upload error (size, quota, unsupported
    type) to keep the picker open and show the server's message, so that I can
    correct the file without starting over.
16. As a backoffice editor, I want the upload control hidden when I lack the
    media-create permission, so that I only see actions I can perform.
17. As a backoffice editor, I want upload in progress to disable the upload
    actions and show a busy state, so that a double click does not upload the
    file twice.
18. As a user of the picker's existing callers, I want choosing a Media to still
    return the same Media shape and still work as before, so that post covers,
    product galleries, the rich-text editor and the settings logo are unaffected.
19. As a backoffice editor, I want picking a Media to set the Image block's
    source to its canonical delivery address, so that the image keeps using the
    existing delivery route and address sweep.
20. As a backoffice editor, I want picking a Media to fill Alt text from the
    Media's alt text only when the Alt text field is empty, so that a description
    I already wrote is never overwritten.
21. As a backoffice editor, I want picking a Media without alt text to leave the
    Alt text field as it is, so that an empty description is not replaced with a
    placeholder.
22. As a backoffice editor, I want choosing a Media to store its width, height
    and blur placeholder when the Media metadata provides them, so that the
    block can reserve the aspect ratio and render a blur placeholder.
23. As a backoffice editor, I want choosing a Media whose metadata has no
    dimensions to still work and fall back to the plain image rendering, so that
    legacy Media does not break the block.
24. As a backoffice editor, I want switching from one Media to another to clear
    the previous Media's stored dimensions, blur and alt-derived metadata when
    the new one does not provide them, so that no stale value leaks into the new
    image.
25. As a backoffice editor, I want **Use URL** as a secondary action for external
    addresses, so that images hosted elsewhere can still be placed without
    uploading them.
26. As a backoffice editor, I want editing the URL manually to drop the stored
    dimensions and blur snapshot, so that an external address is never treated
    as a Media rendition and never gets a stale placeholder.
27. As a backoffice editor, I want a **Remove** action that clears the image and
    its stored metadata, leaving the block's placeholder visible, so that I can
    start over or empty the block.
28. As a backoffice editor, I want the Image field's existing Alt text, Link,
    Object fit and Loading controls to remain available, so that the media flow
    does not remove current authoring capabilities.
29. As a backoffice editor, I want a picked Media with dimensions to render
    through the existing responsive image loader, so that the browser requests
    an AVIF or WebP rendition sized for the viewport and pixel density instead
    of the original file.
30. As a backoffice editor, I want the width, height and blur placeholder from
    the Media metadata to reach the rendered image, so that the block reserves
    space (no layout shift) and shows the blur placeholder while loading.
31. As a backoffice editor, I want the image's `sizes` hint to follow the block's
    authored Width at each Breakpoint automatically, so that I do not have to
    manage a technical attribute to get a right-sized download.
32. As a backoffice editor, I want a Width of `400px` to yield a `400px` sizes
    hint and a Width of `50%` to yield an approximate `50vw`, with empty, auto
    or unconvertible widths falling back to `100vw`, so that the browser makes a
    sensible choice without a new control.
33. As a backoffice editor, I want the Eager Loading option to map to eager
    loading plus a high fetch priority, so that an above-the-fold hero image is
    fetched early.
34. As a backoffice editor, I want the existing Lazy option to remain lazy by
    default, so that below-the-fold images do not compete with the hero.
35. As a visitor, I want the Image block to render the same markup and classes
    on the published page and in the editor canvas, so that the editor is a
    faithful preview and selection still works.
36. As a visitor, I want an Image block with a Link to keep its anchor as the
    block root, with navigation made inert in the canvas, so that the link
    behaves as it does today.
37. As a visitor, I want an Image block with an external URL or without stored
    dimensions to keep the existing plain image markup, so that nothing changes
    for content that was never picked from the Media library.
38. As a visitor, I want an Image block's Decoration, Object fit, Size and
    Spacing to continue applying as before, so that adding responsive rendering
    does not alter how the image is styled.
39. As a maintainer, I want existing stored Image documents without width,
    height or blur metadata to render unchanged, so that no migration is needed.
40. As a maintainer, I want the Media picker's image-only requirement and
    direct upload to work through the shared picker without a second picker
    component, so that the library flow cannot drift between callers.
41. As a maintainer, I want a pure helper that derives the `sizes` hint from the
    block's responsive Width, so that its conversion rules can be tested without
    a browser.
42. As a maintainer, I want the media query filter in `media.getMany` filtering
    images on the server and counting pages after the filter, so that an
    image-only list fills its pages with images instead of returning short pages
    mixed with files.
43. As a quality owner, I want existing Image block tests for links, roots and
    panel copy updated for the new source control, so that the suite keeps
    describing the real interface.
44. As a quality owner, I want the picker's upload, duplicate and error flows
    covered at the component seam and verified once in the browser, so that the
    most interactive path is not left to manual testing only.

## Implementation Decisions

### Storage and data shape

- The Image block continues to store only the canonical source string in
  `image.src`; no `mediaId` or relational reference is added. Existing consumers
  keep the URL-based contract, the address sweep keeps rewriting stored Puck
  URLs, and archived Media keep serving.
- `ImageProps` gains three optional snapshot fields sourced from the chosen
  Media's metadata:

  ```ts
  type ImageProps = {
    src?: string;
    alt?: string;
    href?: string;
    objectFit?: "fill" | "contain" | "cover" | "none" | "scale-down";
    loading?: "lazy" | "eager";
    width?: number;
    height?: number;
    blurDataURL?: string;
  };
  ```

- The snapshot fields are derived, not independently authorable: they are
  written when a Media is picked, cleared when the source is cleared or edited
  manually, and replaced on every new pick. They remain optional so existing
  documents and external URLs render unchanged.
- Resetting/clearing the image clears `src` and the derived snapshot together;
  changing the URL by hand clears the snapshot; choosing a Media overwrites all
  three with the new Media's values, omitting any the metadata lacks.
- Alt text is filled from the Media's alt text only when the current Alt field
  is empty. A non-empty Alt is never overwritten by a pick.

### Media picker

- The existing shared picker (`SelectMediaModal`, opened through the global
  modal store) remains the single picker. It gains an optional option passed in
  the modal's data to restrict the listing to images; callers that do not pass
  it keep their current listing. The Image block passes the image restriction.
- The server listing procedure `media.getMany` gains an optional Media type
  filter. The filter is validated against the existing Media type enum, is
  applied before pagination and affects `total`/`totalPages` so an image-only
  listing paginates only images. Existing calls without the filter are
  unchanged.
- The picker's existing chrome (title, search, grid, Load More) is kept; the
  search input becomes controlled, cards are selectable controls with accessible
  labels/keyboard activation, and loading/empty/error states are shown without
  a code path that silently renders blank cards.
- Direct upload lives inside the picker dialog: a button opening a native file
  input that accepts images, plus drag-and-drop over the dialog. It uses the
  existing upload route's contract (multipart file; default name from the
  uploaded file name; no alt text; My Drive root) and the same Media create
  permission gate. On success the returned Media is selected through the same
  callback path and the picker closes. On a duplicate conflict the returned
  existing Media is selected the same way. Other errors show the existing error
  message and keep the picker open. While uploading, upload actions are
  disabled.
- The `Create Media` modal remains the library's full upload form and is not
  used from inside the picker anymore. Existing picker callers benefit from the
  fixed upload flow without changing their callbacks.
- Media queries are invalidated after upload using the existing library
  invalidation hook so the next picker open sees the new Media.

### Image field UI

- The Image field keeps its accordion and the existing Alt text, Link, Object
  fit and Loading controls. The plain Image URL input becomes a secondary
  **Use URL** path rather than the default surface.
- The field shows an image preview (placeholder when empty), a primary
  **Choose from Media** / **Change image** action, a secondary **Use URL**
  disclosure containing the URL input, and a **Remove** action.
- Field copy follows the panel's sentence-case convention; affected panel-copy
  expectations are updated.

### Responsive rendering and `sizes`

- When `image.src` and numeric `width`/`height` are present, the Image block
  renders with `next/image` using the app's existing custom media loader and
  rendition manifest, default quality, the block's existing `objectFit` styling,
  `loading` from the image's Loading option, `fetchPriority="high"` only for
  Eager, and the blur placeholder when `blurDataURL` exists. No automatic
  `preload` link is added.
- When dimensions are absent (external URL, hand-edited URL, Media without
  metadata), the block keeps the existing plain `<img>` rendering with the same
  classes, `loading`, `alt`, `objectFit` and decoration handling.
- A pure helper derives the `sizes` attribute from the block's authored Width
  across the existing desktop/tablet/mobile Breakpoints, following the same
  cascade as the style ladder. Conversion: a percentage maps to the same numeric
  `vw`; a fixed valid CSS length is kept; empty, `auto`, `fit-content` or
  unconvertible values fall back to `100vw`. Widths inherited from a wider
  Breakpoint contribute the same value to narrower Breakpoints until overridden.
  The helper emits media conditions matching the existing Breakpoint ladder.
  The hint is never stored in the document.
- The image element stays inside the existing block root (anchor when `href` is
  set, otherwise div); the anchor/root inert-link behaviour in the canvas and
  Decoration applied to the image are unchanged. Canvas and public rendering
  use the same code path, including inside the Puck canvas iframe.
- No Prisma schema change, migration, upload API change or delivery route
  change is needed. The only server change is the optional Media type filter on
  `media.getMany`.

## Testing Decisions

A good test asserts externally observable behaviour — a picked Media updating
the field props, a stored document rendering an `<img>` or `next/image` output
with the expected attributes, a filtered listing returning only images, or an
upload selecting its result — and does not assert internal call order or mirror
implementation structure.

### Server seam (existing)

- Media router/service tests (`media-router.test.ts`,
  `media-service.test.ts`): `media.getMany` with the type filter returns only
  Media of that type, keeps the total/page count consistent with the filter, and
  behaves exactly as before when the filter is omitted; malformed type values
  are rejected or ignored per the existing validation convention.
- No new route or schema tests are needed because upload uses the existing
  `POST /api/media` contract.

### Media picker seam

- Highest existing seam: a component test in the style of the existing dialog
  tests (`links-dialog.test.tsx`, `menu-items-dialog.test.tsx`) mounted in
  happy-dom with mocked tRPC/modal hooks and a mocked upload request. Cover:
  the image-only option is passed into the listing query; selecting a card
  invokes the callback with the Media and closes; direct upload success selects
  the returned Media and closes; a duplicate response selects the existing
  Media; a server error keeps the dialog open and shows the message; the upload
  control is hidden without create permission; the search input stays
  controlled and the debounced query updates.
- A browser probe verifies the real file-dialog/drag-drop upload and the
  immediate selection in the builder, since happy-dom cannot exercise a native
  file chooser.

### Image field seam

- Happy-dom field tests in the style of the existing field tests
  (`style-base-fields.test.tsx`, `button-content-field.test.tsx`): opening the
  picker from the field passes the Media callback; a returned Media writes
  `src`, `width`, `height`, `blurDataURL` and fills `alt` only when empty;
  missing metadata leaves those fields unset and clears stale ones; manual URL
  edits clear the snapshot; Remove clears the image and snapshot; reset
  affordances behave as the existing props do.
- `panel-copy.test.tsx` and the field-grammar test are updated for the new
  labels and the custom field.

### Image block render seam

- Unit tests for the pure `sizes` helper cover percentage → vw, fixed px/rem/
  vw lengths, auto/empty/unconvertible fallback, Breakpoint cascade and the
  emitted media conditions.
- Image block render tests (the same happy-dom/SSR style as `inline-roots.test.tsx`
  and `button-block.test.tsx`): with dimensions, the output renders a responsive
  image with `srcSet`/`sizes`, `loading`, `fetchPriority`, blur placeholder and
  the derived sizes; without dimensions or with an external URL, the output is
  the plain `<img>` markup; link, inert canvas anchor, objectFit and decoration
  are preserved; canvas and public render outputs match. `render-pipeline.test.tsx`
  and existing Image/canvas-link tests are extended or adjusted where the
  source control or image markup changed.
- A browser probe verifies a picked Media in the canvas and on the published
  page: the rendition URL changes with viewport width in the network panel and
  the element reserves its aspect ratio.

### Verification before landing

Run the project's standard checks: lint, typecheck, the full test suite, the
production build against the agent database, and `check:doc-citations` when
documentation or paths change. Update `docs/media.md` for the picker's upload
and type-filter behaviour if needed.

## Out of Scope

- Storing a `mediaId` or another relational reference on Puck images; media
  usage counting, delete blocking or warnings for images referenced inside Puck
  JSON; propagating Media replacement to stored URLs.
- Migrating or rewriting existing Image documents; adding width/height to legacy
  documents automatically.
- Changes to Media upload, quota, rendition generation, delivery route or
  address sweep.
- Moving other URL-only image inputs (Brand logo, Navbar card image) onto the
  Media picker.
- Folder browsing, multi-select, image editing/cropping, editing name or alt
  text inside the picker, upload progress percentages, uploading to a chosen
  folder, or a redesign of the picker chrome.
- Automatic `preload` links for LCP, responsive rendering for external URLs,
  and generating blur placeholders for external images.
- Any animation/Animations field work (separate spec).

## Further Notes

- The Media picker is mounted globally by the admin modal provider, which is
  present in the page and site-region builder routes; a Puck custom field can
  therefore open it through the existing modal store.
- The picker's Recent read, search debounce and Load More are already shared
  with the library; the optional type filter belongs to the listing query so
  the picker does not filter one page at a time in the browser.
- The snapshot fields are deliberately derived from Media metadata at pick
  time: width, height and blur describe the chosen rendition set. If the Media
  is replaced later or the URL is edited by hand, the snapshot can become stale,
  which is why the manual URL path clears it and why the plain fallback exists.
- ADR-0026 (media storage seam and pregenerated renditions) and
  `docs/media.md` remain the reference for delivery keys, the manifest token and
  the address sweep; no new ADR is required for this additive URL-only change.
- `ImageBlock` keeps `inline: true`, its CSS ID in Layout, its existing
  Decoration-on-image placement and its no-default-props behaviour.
