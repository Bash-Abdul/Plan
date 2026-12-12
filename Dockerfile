FROM node:24-bookworm-slim AS build
WORKDIR /dayfold
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/api apps/api
RUN npm run build --workspace=@dayfold/api

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /dayfold
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --omit=dev --workspace=@dayfold/api
COPY --from=build --chown=node:node /dayfold/apps/api/dist apps/api/dist
USER node
WORKDIR /dayfold/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
