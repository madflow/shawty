FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS base
WORKDIR /workspace
ENV TURBO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.23.0

FROM base AS prune
RUN npm install --global turbo@2.11.13
COPY . .
RUN turbo prune @repo/database --docker

FROM base AS build
COPY --from=prune /workspace/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=prune /workspace/out/full/ .
COPY tsconfig.json turbo.json ./
COPY scripts/stage.mjs scripts/stage.mjs
RUN pnpm exec turbo run build --filter=@repo/database && node scripts/stage.mjs @repo/database .artifacts/runtime

FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /workspace/.artifacts/runtime/ ./
USER node
ENTRYPOINT ["node", "dist/migrate.mjs"]
