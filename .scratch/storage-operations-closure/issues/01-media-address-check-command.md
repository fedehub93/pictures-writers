# 01: Media address check command

**What to build:** An operator can prove that every stored file answers on its canonical address, as a visitor would see it. The command walks the stored-file records, requests each canonical address, reports the totals, names the first failure and exits non-zero when anything fails. It is read-only and takes no arguments. It is the gate before the purge, after a restore and after any change to delivery. The same change closes the delivery response coverage gap: the unsatisfiable-range and suffix-range paths are asserted.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The command mutates nothing and produces the same output when run twice.
- [x] Every stored file is requested on its canonical address; the summary reports the number of files, successes and failures.
- [x] The first failure names the file, its address and the status it answered; the process exits non-zero when at least one failure exists.
- [x] A file whose object is missing is reported as a failure, not as a crash or a stack trace.
- [x] The delivery route answers an unsatisfiable range with 416 and a suffix range with the tail of the object, both covered at the route's own seam.
- [x] The command is documented where the other media commands are, including when to run it and what a non-zero exit means.

## Comments

**2026-11-30 - landed in `aff3e75a`.**

`npm run media:check-addresses` walks every `StoredFile` in id order, requests its canonical
`/media/<key>` or `/files/<key>` address with `HEAD` (status without transferring the object), and
reports the origin, `files`, `succeeded`, `failed` plus the first failure's stored-file id, address
and status. A status at or above 400, a request that never answered, or one that passed the
ten-second timeout is a failure and exits `1`; a missing local object answers `404` and is
reported, not thrown. The origin is `NEXT_PUBLIC_APP_URL`; the command refuses to run when it is
unset rather than checking another server, and takes no arguments.

The delivery-route seam gained the two missing range paths: an unsatisfiable range answers `416`
with `Content-Range: bytes */<size>`, and a suffix range answers the tail of the object.

Documented in `docs/media.md` ("Address check") and `docs/self-hosting/08-operations-runbook.md`
(4bis.6bis, plus the restore sequence), including when to run it and what a non-zero exit means.

Verification: `npm run lint` (0 errors, 250 pre-existing warnings), `npm run typecheck`, the full
suite (`309` files, `2808` tests) and `npm run check:doc-citations` (`97` docs, 0 broken
citations). The new tests are `src/modules/media/server/__tests__/address-check.test.ts` and the
two range cases in `src/app/media/[...path]/route.test.ts`. No browser probe ran.

**2026-11-30 - the restore drill found a trailing-slash false green; fixed in `08352c88`.**

On a real Next server the canonical address of an extensionless original
(`/media/<key>/original`) answers `308` to its slashed twin, and the delivery route answers only at
the target. With `redirect: "manual"` the command counted the `308` as success, so an object that
was missing under the slashed path still reported `failed: 0` - the purge gate could pass with the
file gone. The in-memory route test could not see this because it calls the handler, not the
router.

`address-check.ts` now follows same-origin redirects (max 3) and still does not follow the provider
hop. A redirect with no `Location`, or a chain longer than three hops, is a failure; the whole
chain shares the ten-second budget, so the command's timeout promise still holds. Four tests cover
the followed redirect, the missing target, a redirect without a target and a loop; the drill moved
one original out of the restored root and got `succeeded: 741`, `failed: 1`, `... status=404`, exit
`1`, then 742/742 after restoring it. `docs/media.md` and runbook §4bis.6bis say same-origin, not
"never", and name the hop cap.

Verification: `npm run typecheck` 0; `npm run lint` 0 errors (250 pre-existing warnings);
`npm run test:run` 309 files / 2812 tests; `npm run check:doc-citations` 98 docs, 0 broken. The
redirect tests inject the transport because the `308` belongs to the Next router, not the route
handler; the route-level proof is the drill's real server.
