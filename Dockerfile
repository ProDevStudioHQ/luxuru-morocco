# LUXURY MOROCCAN website. Used by Dokploy ("Dockerfile" build type) or any Docker host.
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM deps AS build
# NEXT_PUBLIC_* values are baked into the build: pass the public site address as a build argument.
ARG NEXT_PUBLIC_SITE_URL=https://prestigemajesticdesign.com
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
COPY . .
RUN npm run build

FROM base AS run
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 LOCAL_UPLOAD_DIR=/app/uploads
# Dev dependencies are kept on purpose: the seed and admin scripts (npm run db:seed:categories, admin:create) use tsx.
COPY --from=build --chown=node:node /app ./
# Shared with the dashboard: mount the same Docker volume at /app/uploads in both apps.
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3000
# Applies pending database migrations, adds the starting pages when there are none, then starts the site.
CMD ["sh", "-c", "npx prisma migrate deploy && (npx tsx prisma/seed-essentials.ts || true) && npx next start -p 3000"]
