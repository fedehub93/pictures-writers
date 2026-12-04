# syntax=docker/dockerfile:1.7

# One image per release. The build reads a disposable, migrated PostgreSQL and
# never an Installation's database; every per-Installation value arrives at
# runtime (see docs/adr/0036-one-image-runtime-configuration.md).
#
# The tag is pinned to the same Node as .nvmrc: npm 12 requires Node >= 24.15,
# so a floating tag can point at an older patch and fail with EBADENGINE.
# When Node moves, update this tag, .nvmrc and the npm pin together.
FROM node:24.18.0-bookworm-slim AS base

ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependencies are installed once and shared by the build and runtime stages.
# `prisma generate` runs from the postinstall hook and reads prisma.config.ts,
# which resolves DATABASE_URL: the value is declared before `npm ci`.
FROM base AS deps

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./

# The disposable build database. It is never an Installation's database and
# the value does not reach the runtime stage.
ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL

RUN npm install -g npm@12.0.2 && npm ci

FROM deps AS builder

COPY . .

# `next build` prerenders pages that call Prisma, so it runs against the same
# disposable database, migrated first. Nothing baked here belongs to a site:
# the database is empty apart from the neutral bootstrap rows.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

# The key is embedded in the build output and must stay stable across releases
# so a Server Action issued by a previous container still decrypts (ADR-0036).
ARG NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
ENV NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY

# Build-only placeholders. Next collects route configuration at build time and
# `src/lib/stripe.ts` and the auth singleton are evaluated at module scope; no
# key or request reaches an external service during the build. These are not
# copied into the runtime stage: every value a container uses is provided at
# start.
ENV STRIPE_API_KEY=sk_test_build_only \
    BETTER_AUTH_SECRET=build-only-secret-never-used-at-runtime \
    BETTER_AUTH_URL=http://localhost:3000 \
    NODE_OPTIONS=--max-old-space-size=3072

RUN npx prisma migrate deploy && npm run build

# The runtime keeps the full application tree: migrations run at container
# start and need the Prisma CLI, and `next start` reads next.config.mjs (which
# imports the media image ladder) and the generated Prisma client.
FROM base AS runner

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/src ./src
COPY --from=builder --chown=node:node /app/generated ./generated
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/scripts ./scripts
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/next.config.mjs ./next.config.mjs
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=node:node /app/tsconfig.json ./tsconfig.json

# Media lives on a volume, never in the image. A named volume copies this
# directory's ownership on first use, so the unprivileged user can write it.
RUN mkdir -p /data/media && chown -R node:node /data/media

ENV MEDIA_STORAGE_LOCAL_ROOT=/data/media

USER node

EXPOSE 3000

# Uses Node's fetch: the slim image has no curl or wget. The trailing slash
# avoids the permanent redirect that `trailingSlash: true` adds.
HEALTHCHECK --interval=30s --timeout=5s --start-period=300s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health/').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "scripts/start-production.sh"]
