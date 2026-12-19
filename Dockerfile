# Versions are pinned. The Playwright tag must match @playwright/test in package.json.
FROM node:26.15.1-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Dev server and checks. compose.yaml mounts the source over /app.
FROM deps AS dev
COPY . .

FROM dev AS build
RUN npm run build

FROM mcr.microsoft.com/playwright:v1.66.1-noble AS e2e
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Production image. Keep this stage last so it is the default target.
FROM nginxinc/nginx-unprivileged:1.31.7-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
