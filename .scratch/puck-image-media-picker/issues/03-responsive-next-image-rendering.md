# 03: Responsive `next/image` rendering for Media-picked images

**What to build:** An Image block whose source has stored numeric `width` and `height` from a picked Media renders through the app's existing `next/image` custom media loader and rendition manifest: responsive `srcset`, a `sizes` hint derived from the block's responsive Width, the stored blur placeholder, object fit, loading and `fetchPriority="high"` for Eager. External URLs or images without stored dimensions keep the existing plain `<img>` markup. The block root (anchor or div), canvas inert links, decoration placement and canvas/public markup parity stay unchanged.

**Blocked by:** 01 — Choose an existing Media for the Image block from an image-only picker.

**Status:** ready-for-agent

- [ ] A pure helper derives `sizes` from the block's authored Width across the existing desktop/tablet/mobile Breakpoints and cascade: a percentage maps to the same numeric `vw`, a valid fixed CSS length is kept, and empty/`auto`/`fit-content`/unconvertible values fall back to `100vw`; it emits media conditions matching the breakpoint ladder and never stores the result in the document.
- [ ] When `src` and numeric `width`/`height` are present, the block renders `next/image` using the existing custom loader and rendition manifest, default quality, the existing `objectFit` styling, the author's loading option, `placeholder="blur"` with `blurDataURL` only when present, and `fetchPriority="high"` when loading is Eager; no automatic preload link is added.
- [ ] When dimensions are absent (external URL, hand-edited URL, Media without metadata), the block renders the existing plain `<img>` markup with the same classes, `alt`, `loading`, `objectFit` and decoration handling.
- [ ] Canvas and published rendering use the same path inside the Puck canvas iframe; the anchor root (when a Link is set) with its inert canvas behavior, CSS ID, layout/size/spacing classes and decoration-on-image placement are preserved with no extra wrapper.
- [ ] Existing documents without snapshot dimensions render exactly as before; no Prisma schema, migration, API or delivery route change is introduced.
- [ ] Tests cover the pure `sizes` helper (percentages, fixed lengths, auto/empty/unconvertible fallback, breakpoint cascade and emitted media conditions), Image block rendering with dimensions (responsive `srcSet`/`sizes`, `loading`, `fetchPriority`, blur placeholder, object fit), the plain `<img>` fallback for external/no-dimension sources, link/inert behavior, and canvas/public parity; existing root/render-pipeline expectations are extended or adjusted.
- [ ] A browser probe verifies a picked Media rendered in the canvas and on the published page requests rendition sizes that change with viewport width, reserves its aspect ratio, and falls back to a plain image for an external URL; `npm run lint`, `npm run typecheck`, `npm run test:puck` then the full test suite, `npm run build:agent` and `npm run check:doc-citations` pass.
- [ ] The size-variable/output behavior of existing style groups is unchanged and no animation class or other root content is displaced.

## Notes

- Out of scope: external URL optimization, generating blur placeholders for external images, automatic preload links, storing `mediaId`/relational references, media usage guards, and picker upload work (tickets 01–02).
- The `sizes` hint is a performance heuristic, not a visual dimension: the block's displayed size stays governed by Size, Object fit and the containing layout. Width approximations may overestimate inside narrower containers, never break rendering.
- Close the ticket following the local issue-tracker protocol after verification.
