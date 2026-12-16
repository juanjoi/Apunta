# Official Node image from its mirror on Amazon ECR Public, so builds do not
# depend on Docker Hub being reachable from the CI runners.
ARG NODE_IMAGE=public.ecr.aws/docker/library/node:24-alpine

# Build
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npx nuxt prepare && npm run build

# Runtime: the compiled output does not need node_modules
FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    NUXT_DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY --from=build --chown=node:node /app/.output ./.output
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/health || exit 1
CMD ["node", ".output/server/index.mjs"]
