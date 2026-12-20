# Build from the frontend folder: docker build --file fan/Dockerfile .
FROM node:26-slim AS packages
WORKDIR /frontend/fan
# .npmrc must be present before the install, because it disables install scripts.
COPY fan/package.json fan/package-lock.json fan/.npmrc ./
RUN npm ci
COPY package.json tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY fan ./

# Development: updates the browser when the code changes. Used by docker-compose.dev.yml.
FROM packages AS dev
# Started without npm, which would report every normal stop as an error.
CMD ["node_modules/.bin/vite"]

FROM packages AS build
RUN npm run build

# Production. It comes last, so it is built unless another stage is requested.
FROM caddy:2 AS production
COPY fan/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/fan/dist /srv
