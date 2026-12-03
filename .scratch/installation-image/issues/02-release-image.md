# 02: A release image that starts

**What to build:** One Docker image per release, built in CI for linux/arm64 and published to
GHCR tagged by commit. The runtime stage carries the Prisma CLI, the migrations and the start
script. A container started against an empty PostgreSQL migrates it and serves the health
endpoint and the home page.

**Blocked by:** 01 (Spike — build against a disposable database).

**Status:** ready-for-agent

**Production:** None while the deployment still builds from source. The image is additive.

- [ ] `docker run` against an empty PostgreSQL applies migrations and serves health and home.
- [ ] The same image against a restored copy of production's database serves the site unchanged.
- [ ] CI builds with a disposable database only and publishes a commit-tagged image; `latest` is not used for deployments.
- [ ] Image size and cold start are recorded in the ticket.
- [ ] The self-hosting documentation that describes the build pack is rewritten to describe the image.
