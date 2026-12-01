FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS base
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

FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /workspace/.artifacts/runtime/ ./
USER node
ENTRYPOINT ["node", "dist/migrate.mjs"]
