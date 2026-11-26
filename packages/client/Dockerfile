# --- build stage ---
FROM node:22-alpine AS build

WORKDIR /app

# Workspace manifests first so the dependency layer is cached between source changes
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/
RUN npm ci -w packages/client

COPY packages/shared ./packages/shared
COPY packages/client ./packages/client

ARG REACT_APP_SERVER_URL=http://localhost:3001
ENV REACT_APP_SERVER_URL=$REACT_APP_SERVER_URL
RUN npm run build -w packages/client

# --- serve stage ---
FROM nginx:alpine

COPY --from=build /app/packages/client/build /usr/share/nginx/html

EXPOSE 80
