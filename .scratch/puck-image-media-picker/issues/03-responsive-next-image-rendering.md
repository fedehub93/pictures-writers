# 03: Responsive `next/image` rendering for Media-picked images

**What to build:** An Image block whose source has stored numeric `width` and `height` from a picked Media renders through the app's existing `next/image` custom media loader and rendition manifest: responsive `srcset`, a `sizes` hint derived from the block's responsive Width, the stored blur placeholder, object fit, loading and `fetchPriority="high"` for Eager. External URLs or images without stored dimensions keep the existing plain `<img>` markup. The block root (anchor or div), canvas inert links, decoration placement and canvas/public markup parity stay unchanged.

**Blocked by:** 01 — Choose an existing Media for the Image block from an image-only picker.

**Status:** done

- [x] A pure helper derives `sizes` from the block's authored Width across the existing desktop/tablet/mobile Breakpoints and cascade: a percentage maps to the same numeric `vw`, a valid fixed CSS length is kept, and empty/`auto`/`fit-content`/unconvertible values fall back to `100vw`; it emits media conditions matching the breakpoint ladder and never stores the result in the document.
- [x] When `src` and numeric `width`/`height` are present, the block renders `next/image` using the existing custom loader and rendition manifest, default quality, the existing `objectFit` styling, the author's loading option, `placeholder="blur"` with `blurDataURL` only when present, and `fetchPriority="high"` when loading is Eager; no automatic preload link is added.
- [x] When dimensions are absent (external URL, hand-edited URL, Media without metadata), the block renders the existing plain `<img>` markup with the same classes, `alt`, `loading`, `objectFit` and decoration handling.
- [x] Canvas and published rendering use the same path inside the Puck canvas iframe; the anchor root (when a Link is set) with its inert canvas behavior, CSS ID, layout/size/spacing classes and decoration-on-image placement are preserved with no extra wrapper.
- [x] Existing documents without snapshot dimensions render exactly as before; no Prisma schema, migration, API or delivery route change is introduced.
- [x] Tests cover the pure `sizes` helper (percentages, fixed lengths, auto/empty/unconvertible fallback, breakpoint cascade and emitted media conditions), Image block rendering with dimensions (responsive `srcSet`/`sizes`, `loading`, `fetchPriority`, blur placeholder, object fit), the plain `<img>` fallback for external/no-dimension sources, link/inert behavior, and canvas/public parity; existing root/render-pipeline expectations are extended or adjusted.
- [x] A browser probe verifies a picked Media rendered in the canvas and on the published page requests rendition sizes that change with viewport width, reserves its aspect ratio, and falls back to a plain image for an external URL; `npm run lint`, `npm run typecheck`, `npm run test:puck` then the full test suite, `npm run build:agent` and `npm run check:doc-citations` pass.
- [x] The size-variable/output behavior of existing style groups is unchanged and no animation class or other root content is displaced.

## Notes

- Out of scope: external URL optimization, generating blur placeholders for external images, automatic preload links, storing `mediaId`/relational references, media usage guards, and picker upload work (tickets 01–02).
- The `sizes` hint is a performance heuristic, not a visual dimension: the block's displayed size stays governed by Size, Object fit and the containing layout. Width approximations may overestimate inside narrower containers, never break rendering.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-17 — code `d7c163e5`** (`feat(puck): render Media-picked Image blocks responsively`).

Implemented ticket 03: added the pure `getImageSizes` helper over the style ladder's width cascade (desktop → tablet → mobile) mapping percentages to vw, keeping fixed CSS lengths, falling back to `100vw`, and emitting mobile-first `min-width` conditions from `BREAKPOINTS`; `renderImageBlock` passes the hint into `ImageBlockUi`. When `image.src` carries finite positive `width`/`height`, the block renders `next/image` with the configured media loader, default quality, object fit, loading, conditional blur placeholder, `fetchPriority="high"` only for Eager, and no `preload` prop; otherwise the existing plain `<img>` markup is unchanged. The root, anchor/inert behavior, CSS ID, layout/size/spacing variables, decoration-on-image and animation class stay on the same elements with no extra wrapper. Added `image-sizes` and `image-block` tests, extended `render-pipeline` and `inline-roots` parity/root cases, moved `mimicPuckSelection` to the shared test helper and updated `docs/puck-canvas.md`; no schema, migration, API or delivery route changes.

Verification: `npm run lint` clean; `npm run typecheck` clean; `npm run test:puck` 85 files / 991 tests passed; `npm run test:run` 362 files / 3393 tests passed; `npm run build:agent` succeeded; `npm run check:doc-citations` 109 docs / 0 broken. Browser probe against the agent database (`dev:agent` + temporary `about-us.png` Media 1920×1344 and temporary Image blocks on the probe page, fixtures removed and page reseeded afterwards): published picked Media requested `/media/default/<id>/1/720.avif` at 1280px and `480.avif` at 390px, the canvas iframe requested `720.avif`, both rendered the expected `sizes`, `srcset`, blur placeholder and aspect ratio (rendered box matched 1920×1344), and the external URL rendered as a plain `<img>` with no `srcset`, `sizes`, `width` or `height`.
