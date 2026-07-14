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

# ---------- build: compila o frontend Angular em modo produção ----------
FROM deps AS build
COPY packages/tsconfig packages/tsconfig
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN npm run build --workspace @barbershop/contracts \
  && npm run build --workspace @barbershop/web -- --configuration production

# ---------- runtime: Nginx não root servindo artefatos estáticos ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY infra/docker/web.nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist/web/browser /usr/share/nginx/html
EXPOSE 8080
