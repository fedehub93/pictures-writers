# The compose file is the Installation contract

**Status**: accepted

ADR-0036 fixed the artifact: one image per release, with every per-Installation value arriving at
runtime. It did not fix what an Installation is made of. This decision does:
`docker-compose.yml` in the repository is the canonical Installation — the release image, its own
PostgreSQL 18, its own media volume and a healthcheck — and the same file runs on a laptop, on a
bare Host and as a Coolify Docker Compose resource. `installation.env` is its environment;
`installation.env.example` documents every value, and the values the application receives are only
the ones that boot it.

The alternative was to keep describing an Installation as a Coolify Application plus a separately
created database and a separately mounted volume. That leaves three things to get right per site,
makes a laptop stack different from the Host, and gives the future Control plane three objects to
create instead of one file plus one first-run call.

Consequences:

- The application pulls a published commit tag; the compose file never builds from source. A
  rollback changes the tag.
- The application's `DATABASE_URL` is derived from the stack's `POSTGRES_*` values, so the two
  cannot disagree. An existing database is reached with a compose override and `--no-deps`, because
  the cutover keeps production's database unchanged.
- Compose prefixes the containers and both named volumes with the project name. That prefix is the
  isolation boundary on a shared Host: each Installation sets a distinct `COMPOSE_PROJECT_NAME`,
  its own `APP_PORT` when it publishes one, and shares nothing except the image.
- Docker's restart policy restarts a process that exits, not one that hangs. The `autoheal` sidecar
  restarts the application when `/api/health/` fails. It needs `/var/run/docker.sock`; that is the
  cost of the requirement that a stopped application comes back without an operator. A
  self-restarting watchdog inside the container was rejected because it cannot ask the daemon to
  restart the container and its state is harder to observe.
- The media volume is `<project>_media` at `/data/media`; `docker compose down` keeps it and only
  `down -v` deletes it. It is part of the backup set beside the database.
- The disposable test database moved to `docker-compose.test.yml` with its own project name, so
  `docker-compose.yml` can be the Installation and no reset script can reach an Installation's
  volumes.
- The current production Coolify application keeps building from source until the cutover
  (ticket 14). This ADR changes the contract for new Installations and for that cutover, not the
  running site.

## Considered options

- **Coolify Application resource (current production)**: the app is a container, but the database
  and the media volume are separate Coolify resources. Rejected as the contract: a new Installation
  is several objects, and a laptop cannot run the same shape.
- **Manual `docker run`**: a one-line command is simpler, but it leaves the volume, the healthcheck,
  the restart policy and the database as operator knowledge. Rejected.
- **Swarm or Kubernetes**: gives restart-on-unhealthy and multi-replica scheduling, but the
  deployment is deliberately single-instance and this block must run on a laptop and a Coolify
  Compose resource. Rejected.
- **No autoheal, healthcheck only**: Docker marks the container unhealthy but never restarts it.
  Rejected: the ticket requires the application to come back after it stops answering.
- **One shared PostgreSQL cluster in the default compose**: cheaper on a Host, but then the default
  stack depends on an object it does not create and two Installations share a failure domain by
  default. Rejected for the default; the override path keeps it available for the cutover.

## Links

- Refines [0036](./0036-one-image-runtime-configuration.md): that ADR decides the image and its
  runtime configuration; this one decides the stack that runs it.
- Revises [0032](./0032-self-hosted-hetzner-coolify.md) for new Installations: Coolify consumes the
  compose file instead of building the application with Nixpacks. The existing production site
  keeps the Nixpacks application until the cutover.
- The operating contract, volumes and verification: `docs/installations/compose-contract.md`.
