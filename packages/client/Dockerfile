# --- build stage ---
FROM node:22-alpine AS build

WORKDIR /app

COPY packages/shared ./packages/shared
COPY packages/client/package*.json packages/client/.npmrc ./packages/client/

WORKDIR /app/packages/client
RUN npm install

COPY packages/client ./

ARG REACT_APP_SERVER_URL=http://localhost:3001
ENV REACT_APP_SERVER_URL=$REACT_APP_SERVER_URL
RUN npm run build

# --- serve stage ---
FROM nginx:alpine

COPY --from=build /app/packages/client/build /usr/share/nginx/html

EXPOSE 80
