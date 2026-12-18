# syntax=docker/dockerfile:1
# Build context is the game/ directory (see docker-compose.yml): the app imports ../shared.

FROM node:22-slim AS deps
WORKDIR /build/app
COPY app/package.json app/package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /build/app
COPY --from=deps /build/app/node_modules ./node_modules
COPY shared /build/shared
COPY app/ ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
# Migrations run on start from one bundled file, so the image needs neither tsx nor drizzle-kit.
RUN npx esbuild scripts/migrate.ts --bundle --platform=node --format=cjs --outfile=migrate.cjs

FROM node:22-slim AS run
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_MANUAL_SIG_HANDLE=true \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    PROBES_FILE=/srv/shared/probes.ru.txt
WORKDIR /srv/app
RUN useradd --system --no-create-home app
# Standalone output is rooted at game/: app/server.js plus the traced node_modules.
COPY --from=build --chown=app /build/app/.next/standalone /srv
COPY --from=build --chown=app /build/app/.next/static ./.next/static
COPY --from=build --chown=app /build/app/drizzle ./drizzle
COPY --from=build --chown=app /build/app/migrate.cjs ./migrate.cjs
COPY --from=build --chown=app /build/app/docker-entrypoint.sh ./docker-entrypoint.sh
COPY --chown=app shared/probes.ru.txt /srv/shared/probes.ru.txt
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s \
  CMD node -e "fetch('http://127.0.0.1:3000/api/day').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["./docker-entrypoint.sh"]
