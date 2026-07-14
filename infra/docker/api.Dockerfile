# syntax=docker/dockerfile:1

ARG NODE_VERSION=22

# ---------- deps: instala todas as dependências do workspace ----------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/tsconfig/package.json packages/tsconfig/
RUN npm ci --no-audit --no-fund

# ---------- build: compila contracts e api ----------
FROM deps AS build
COPY packages/tsconfig packages/tsconfig
COPY packages/eslint-config packages/eslint-config
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN npm run build --workspace @barbershop/contracts \
  && npm run build --workspace @barbershop/api

# ---------- prod-deps: somente dependências de produção ----------
FROM deps AS prod-deps
COPY infra/docker/strip-dev-deps.js ./strip-dev-deps.js
RUN node strip-dev-deps.js \
  && rm -rf node_modules \
  && npm install --omit=dev --no-audit --no-fund \
  && rm strip-dev-deps.js

# ---------- runtime: imagem final enxuta, usuário não root ----------
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=prod-deps /repo/package.json ./package.json
COPY --from=build /repo/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build /repo/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/apps/api/dist ./apps/api/dist
USER node
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]
