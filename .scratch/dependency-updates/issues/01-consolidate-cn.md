---
Status: ready-for-agent
Type: task
---

# Consolidate the two class-name mergers on the `cn` package

## Goal

One implementation of "which Tailwind class wins" for the whole app, instead of two
that can drift apart.

## Context

The repo carries two functions called `cn` that do the same job:

- `src/shared/lib/utils.ts` exports `cn(...inputs) = twMerge(clsx(inputs))`, and 164
  files import it from there.
- Six vendored shadcn primitives — `alert`, `button`, `input`, `input-group`, `select`,
  `textarea` — import `cn` from the npm package `cn@0.5.2`, which is shadcn's compiled
  drop-in replacement for `clsx` + `tailwind-merge`.

Neither is wrong, but the rule is implemented twice and the two engines already differ:
`tailwind-merge` 3.7.3 versus the engine bundled in `cn`. The moment one is updated and
the other is not, `<Button className="p-2 p-4">` can resolve differently from a
`<div className="p-2 p-4">`, and no test looks at class strings.

The direction of travel is the package, not the local helper: the shadcn CLI generates
`import { cn } from "cn"`, so removing the dependency would break every future
`npx shadcn add` until each generated import is rewritten by hand.

`clsx` and `tailwind-merge` are imported by `utils.ts` alone, so they leave with the
helper.

## Acceptance criteria

- [ ] Every `cn` import in the repo points at the `cn` package.
- [ ] `src/shared/lib/utils.ts` keeps `getFirstCharUppercase` and `simpleHash` and no
      longer exports `cn`.
- [ ] `clsx` and `tailwind-merge` are gone from `package.json` and the lockfile.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:run` and
      `npm run build:agent` pass.
- [ ] A visual check of one admin table, one form and the dashboard — the three places
      where conflicting utility classes are most likely to show up.
- [ ] The commit says the migration is mechanical: class strings do not change.
