# Test suite speed

**Status:** done

The full suite (`npm run test:run`) takes roughly five minutes, and almost none of that time is assertions. On 2026-12-03, with `vitest@4.1.12` and 305 test files, the run reported:

```
Duration  291.01s (transform 8.08s, setup 2.62s, import 151.77s, tests 86.91s, environment 10.29s)
```

**`import` is 52% of the run and `tests` is 30%.** Every one of the 305 files boots a fresh worker, evaluates the same 1,350 modules again (`db.ts`, Prisma, React, TipTap), and only then runs its assertions. The suite is serial (`fileParallelism: false`), so those boots happen one after another.

That serialism is not an oversight: the tests share one PostgreSQL database (`pictures_writers_test`, port 5433). 116 of 303 test files import `db`, and 34 of them call an unscoped `deleteMany()` — `settings-bootstrap.test.ts` wipes `Settings`, `site-regions.test.ts` wipes every `SiteRegion`, and most of `mails/*` and `scheduler/*` do the same for their tables. Running two files at once against one database means they delete each other's fixtures, which fails intermittently rather than reliably. Turning on `fileParallelism` today would turn a deterministic suite into a flaky one.

## Measured facts

Upgrading Vitest 4.1.12 → 5.1.2 (Vite 8.3.8 → 8.4.1) was done first, as maintenance rather than as a speed fix. It changed nothing in the tests and made the run 4% faster:

| Run | Vitest | Wall clock | `import` | `tests` |
| --- | --- | --- | --- | --- |
| Baseline | 4.1.12 | 291.8s | 151.8s | 86.9s |
| After upgrade | 5.1.2 | 279.5s | 134.3s | 86.9s |

Both are single runs on Windows, Node 24.18.0, test database in Docker. Medians of three runs are needed before any future change is judged.

`vitest doctor` was started and stopped after its 720s timebox, so its alternative configurations were never measured. It did confirm the baseline (`measuring baseline (pool: forks · isolate: true)... 270.26s`) and Vitest 5 prints the largest known lever on every run:

```
Import  1350 modules were evaluated 13995 times · 134.28s total, 55% of tracked time
        ~121.33s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
```

The database-free lane (`vitest.unit.config.ts`) already runs in parallel as of 2026-12-03: 9 files / 100 tests take 0.31s instead of 1.06s, and nothing there touches the database.

## Options

1. **`isolate: false` in the full suite.** The cheapest lever by far (~120s by Vitest's estimate) and the riskiest: files in one worker would share the module registry, so `vi.mock` registrations and module-level state leak between files. Needs an experiment proving the suite still passes, run repeatedly to catch order dependence.
2. **Schema per worker.** Give each worker its own PostgreSQL schema via `?schema=` in `DATABASE_URL`. Feasible without touching application code: `tests/setup.ts` sets `DATABASE_URL` before the module graph loads, and `src/shared/lib/db.ts` builds its adapter at import time. Costs: 100 migrations per worker (migrate once and clone, or accept few workers), cleanup per schema, and a CI check that `max_connections` is respected.
3. **Split the lanes.** Run the 187 database-free files in parallel and the 116 database files serially, as two Vitest projects. No schema work; caps the win at the database-free half.
4. **Leave it.** Five minutes on a 305-file suite is not obviously a problem; the cost is developer patience and CI minutes.

## Constraints a future ticket must respect

- Advisory locks are **per database, not per schema** (`settings.ts`, `media-quota.ts`, `media-folder-service.ts`). Separate schemas do not break them, but those code paths still serialize across workers. `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK` only covers migrations.
- Media tests already isolate on the filesystem with `mkdtemp` per file, so disk is not a parallel hazard.
- `pg` pools are capped at `max: 4` per process on purpose (see the comment in `db.ts`); more workers multiply that against the server's `max_connections`.
- CI runs a single `postgres:16` service on one database; any per-worker scheme must work there, not only locally.

## Out of scope

- Application code changes to make tests parallel-safe (e.g. removing singleton semantics from `Settings`).
- The naturally parallel `test:unit` lane, which is already done.
- Any change to what the test database is, or where it runs.

## Further notes

`vitest doctor` also flagged two configuration cleanups that belong to this area, not to the speed problem:

- `vite-tsconfig-paths` is now redundant: Vite resolves tsconfig paths natively via `resolve.tsconfigPaths: true`, and the plugin warns on `.reference/puck` tsconfigs.
- `vitest.config.ts` is loaded as CommonJS while using ESM syntax; Vite's future `configLoader: 'native'` will require `.mts` or `"type": "module"`.

Both are separate tickets if they are worth doing at all.

## Outcome (2026-12-18)

Implemented **one cloned database per Vitest worker** (`CREATE DATABASE ... TEMPLATE`) instead of schema-per-worker: it isolates advisory locks too, and it leaves intact the migrations that qualify `"public".` explicitly. `tests/global-setup.ts` resets the base `public` schema, runs `prisma migrate deploy`, seeds the Installation Settings row through `getSettings()`, then recreates `pictures_writers_test_wN` clones for the run's worker budget. `tests/setup.ts` points each worker at its own clone via `VITEST_POOL_ID`; `vitest.config.ts` runs files in parallel with `maxWorkers` defaulting to 4, capped at `availableParallelism()` (override with `VITEST_MAX_WORKERS` or `--maxWorkers`). The local test container runs on tmpfs with fsync/synchronous_commit/full_page_writes disabled; CI keeps its own service container. Tests that mutate the singleton Settings row now restore it through `src/puck/__tests__/settings-fixture.ts`, so file order inside a worker does not matter.

Measured on Windows, Node 24.18.0, 364 files / 3417 tests, all passing: baseline 534.6s; default 4 workers 163.3s (final code); `VITEST_MAX_WORKERS=8` 133.4s (measured before the final schema-reset and clamp additions). `isolate: false`, Vitest project splitting and CI container changes were left out.
