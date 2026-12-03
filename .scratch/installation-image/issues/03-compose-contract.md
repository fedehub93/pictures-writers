# 03: The compose contract

**What to build:** `docker-compose.yml` becomes the canonical Installation: the application, a
PostgreSQL service, the media volume, a healthcheck and the environment shape. The same file
runs on a laptop, on a bare Host and as a Coolify Docker Compose resource, and a fresh stack
yields a healthy Installation with an empty, migrated database.

**Blocked by:** 02 (A release image that starts).

**Status:** ready-for-agent

**Production:** None; the existing application keeps running as it is.

- [ ] `docker compose up` on a laptop yields a healthy Installation with an empty, migrated database.
- [ ] The environment holds only the values that boot the container, and the file documents each one.
- [ ] The media volume survives `docker compose down` and is never shared with another stack.
- [ ] The healthcheck restarts the container when the application stops answering.
