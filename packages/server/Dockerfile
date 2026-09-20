FROM node:22-alpine

WORKDIR /app

COPY packages/shared ./packages/shared
COPY packages/server/package*.json ./packages/server/

WORKDIR /app/packages/server
RUN npm install --omit=dev

COPY packages/server ./

ENV PORT=3001
EXPOSE 3001

CMD ["node", "index.js"]
