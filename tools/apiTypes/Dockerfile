FROM node:26-slim
WORKDIR /work
# .npmrc must be present before the install, because it disables install scripts.
COPY package.json package-lock.json .npmrc ./
RUN npm ci
USER node
CMD ["node_modules/.bin/openapi-typescript", "openapi.json", "--output", "shared/apiTypes.d.ts", "--root-types", "--root-types-no-schema-prefix", "--immutable"]
