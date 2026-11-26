FROM node:22-alpine

WORKDIR /app

# Workspace manifests first so the dependency layer is cached between source changes
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/
RUN npm ci --omit=dev -w packages/server

COPY packages/shared ./packages/shared
COPY packages/server ./packages/server

WORKDIR /app/packages/server

ENV PORT=3001
EXPOSE 3001

CMD ["node", "index.js"]
