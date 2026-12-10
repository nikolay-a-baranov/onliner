FROM node:24.15.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY assets ./assets
COPY tools ./tools
COPY index.html sandbox.html manifest.webmanifest ./
COPY sandbox ./sandbox
COPY app ./app
COPY .github/workflows/build.yml .github/workflows/build.yml
RUN npm run verify
ARG ONLINER_BASE_URL=https://futro-s920.jackalope-smoot.ts.net:8443
RUN ONLINER_BASE_URL="$ONLINER_BASE_URL" npm run build
RUN node tools/build.js --stage /web

FROM node:24.15.0-bookworm-slim
ARG ONLINER_PACKAGE_LOCK_SHA256=unmanaged
LABEL org.onliner.package-lock-sha256="$ONLINER_PACKAGE_LOCK_SHA256"
WORKDIR /app
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /web /app/web
RUN find /app/web -type d -exec chmod 0755 {} + \
    && find /app/web -type f -exec chmod 0644 {} +
USER node
EXPOSE 5173
CMD ["node", "/app/node_modules/http-server/bin/http-server", "/app/web", "-a", "0.0.0.0", "-p", "5173", "-c0", "--gzip"]
