# 05: Contract Puck rendering to the canonical style shape

**What to build:** After every stored document has been migrated, Puck reads only `styles.base` for authored base styles. The application no longer carries a permanent compatibility path for the previous shape.

**Blocked by:** 04: Migrate every stored Puck document to the style base.

**Status:** ready-for-agent

- [ ] Public rendering and the editor use the canonical style shape exclusively.
- [ ] The temporary legacy reader from the expand phase is removed.
- [ ] A guard or test identifies any remaining legacy style props in document fixtures.
- [ ] All migrated Pages and Site regions retain their previous appearance.
- [ ] The migration remains a separate operator-run document transform, not a Prisma schema migration or build-time data write.
