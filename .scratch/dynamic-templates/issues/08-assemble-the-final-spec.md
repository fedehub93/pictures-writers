# Assemble the final spec

Type: task
Status: resolved
Blocked by: 04, 05, 06, 07

## Question

No open decisions: assemble **`.scratch/dynamic-templates/spec.md`** from the answers of the decision tickets (composition, data model/assignment, pipeline/cache/security, picker) and the ADRs written along the way. The spec includes:

- the v1 perimeter (the 4 confirmed page types) and the fallback on today's views;
- a decision register with links to the ADRs and the tickets;
- the remaining fog (tag archive, blog index, shop listing, per-entity override) as the post-v1 roadmap;
- out of scope (conditional header/footer, legacy Widget retirement, user CPTs);
- a proposed split into implementation tickets.

Final review with the user before closing: the spec is the map's destination.

## Answer

Resolved 2026-12-29. The spec is written at [`spec.md`](../spec.md) and **approved by the user** in the final review — the map's destination is reached.

1. **The spec** assembles the four decision tickets and ADR-0057/0058/0059: problem/solution, 42 user stories, implementation decisions by area, testing decisions, out of scope, a decision register linking every ADR and ticket, the post-v1 roadmap and known v1 limitations.
2. **The last fog graduated**: the exhaustive source-per-field list is derived from the models and tabulated in the spec (post detail 8 sources, product detail 10 including per-type `product.metadata.*`, archives 3, settings 9 — each with its compatibility category: text/image/url). Judgment calls made while deriving it, confirmed by the user: the gallery as `product.firstGalleryImage` plus a dedicated whole-gallery block; archive listings through the existing collection blocks driven by the page's category context; author URLs excluded (no author routes); `product.isFree` as a text source rendering the free label.
3. **The implementation split was born at the user's instruction** via `to-tickets`: seven `ready-for-agent` tickets 09–15 under `issues/`, tracer-bullet slices with explicit blocking edges — 09 schema/registry (no blockers) → 10 assignment engine + admin section, 11 token grammar + pure resolver (parallel) → 12 hydrate pass + dispatcher + Post body → 13 source inventory + canvas sample entity → 14 the picker; 15 gallery block + archive listings (blocked by 12 and 13).
4. The map's fog section is empty; the out-of-scope note on the implementation is updated to point at the born tickets.
