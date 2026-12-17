# 02: Direct upload inside the Media picker selects the new Media immediately

**What to build:** The Media picker dialog gains a direct upload path: an upload button opening a native image file chooser and drag-and-drop over the dialog accept image files, upload them through the existing media upload endpoint (file name as default name, no alt text, My Drive root, existing create-permission gate) and, on success, invalidate the library queries, select the returned Media through the picker callback and close the dialog in one step. A duplicate file selects the existing Media returned by the conflict; other errors keep the dialog open and show the existing server message. Upload actions are disabled with a busy state while a file is uploading. The old upload action no longer replaces the picker with the Create Media modal; that full form stays available in the Media library.

**Blocked by:** 01 — Choose an existing Media for the Image block from an image-only picker.

**Status:** done

- [x] The picker offers a direct upload action whose file input accepts images only, plus drag-and-drop of an image file over the dialog.
- [x] Upload uses the existing `POST /api/media` multipart contract with the uploaded file name as the default name, no alt text and My Drive root; the upload control is hidden without the existing media-create permission and disabled while an upload is in progress.
- [x] On success the library queries are invalidated, the returned Media is passed to the picker's existing callback and the dialog closes, so the Image field and every other picker caller receive the new Media immediately.
- [x] On a duplicate conflict the existing Media from the response is selected the same way instead of failing.
- [x] On any other error the dialog stays open, shows the existing server error message, and the upload can be retried without reopening the picker.
- [x] Existing picker callers keep their callbacks and Media shape unchanged and now get the same immediate-selection upload flow; the Create Media modal remains reachable from the Media library and is no longer opened from inside the picker.
- [x] Component tests cover upload success (callback receives the new Media and dialog closes), duplicate (callback receives the existing Media), server error (dialog stays open with message), permission hidden and busy-state disabling, with the upload request mocked.
- [x] A browser probe verifies a real upload through the file input and drag-and-drop in the builder selects the image and closes the picker; `docs/media.md` documents the picker's direct upload and image-type filter; `npm run lint`, `npm run typecheck`, `npm run test:puck` then the full test suite and `npm run build:agent` pass.
- [x] No Prisma schema, migration, upload API or delivery route change is introduced.

## Notes

- Out of scope: responsive `next/image` rendering (ticket 03), editing name/alt/folder or progress percentages inside the picker, uploads to a chosen folder, and media editing/cropping.
- The upload control was previously the shared MediaCreateAction opening the full Create Media modal; replace only the picker's upload entry, preserving the permission gate and existing error/duplicate semantics.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-17 — code `e91398f0`** (`feat(puck): upload directly inside the Media picker`).

Replaced the picker's Create Media action with a direct upload path: an `Upload image` button opens a hidden `input[type="file"]` accepting `image/*`, and an image dropped over the dialog uploads the same way with a drop overlay. The control is gated by `PERMISSIONS.MEDIA_CREATE` and disabled while uploading. Uploads post multipart `POST /api/media` with `file` and the file name as `name`, no `altText` and no `folderId` (My Drive root), invalidate the library queries through `useMediaInvalidation`, and pass the returned Media to the existing picker callback before closing. A 409 duplicate selects `response.data.media`; other errors keep the dialog open with the server's JSON `error` or plain-text message and allow retry. Updated `docs/media.md` and the shared action comment; the Create Media modal remains in the Media library and is no longer opened by the picker. Component tests cover chooser upload, drop upload, duplicate selection, server error and retry, plain-text error, removed permission controls, and busy-state disabling.

Verification: `npm run lint` 0 errors; `npm run typecheck` clean; `npm run test:puck` 83 files / 972 tests passed; `npm run test:run` 360 files / 3374 tests passed; `npm run build:agent` succeeded; `npm run check:doc-citations` 109 docs / 0 broken. Browser probes against the agent database with a temporary Image block fixture (fixtures removed and `npm run agent:seed` rerun afterwards): the file input accepted `image/*` and uploaded `probe-chooser.webp`, and a DataTransfer drop with the overlay shown uploaded `probe-drop.webp`; both closed the picker and updated the panel preview and canvas image to `/media/default/<id>/1/original?mt=…` with no page errors.
