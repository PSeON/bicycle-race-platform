# Build from the frontend folder: docker build --file fan/Dockerfile .
FROM node:26-slim AS build
WORKDIR /frontend/fan
# .npmrc must be present before the install, because it disables install scripts.
COPY fan/package.json fan/package-lock.json fan/.npmrc ./
RUN npm ci
COPY tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY fan ./
RUN npm run build

FROM caddy:2
COPY fan/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/fan/dist /srv
