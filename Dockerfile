# Шлюз + веб-демо приложения в одном контейнере. Сборка: docker build -t mydoc .
FROM node:22-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/mobile/package.json apps/mobile/
COPY apps/gateway/package.json apps/gateway/
RUN npm ci
COPY apps apps
# Веб-демо обращается к API по тому же адресу, с которого загружено.
RUN cd apps/mobile && EXPO_PUBLIC_API_URL=same-origin EXPO_NO_TELEMETRY=1 npx expo export -p web --output-dir /web

FROM node:22-slim
WORKDIR /app/apps/gateway
COPY apps/gateway/package.json ./
RUN npm install --omit=dev --no-package-lock
COPY apps/gateway/src src
COPY --from=web /web /web
ENV NODE_ENV=production WEB_DIR=/web DB_PATH=/tmp/gateway.db PORT=8787
EXPOSE 8787
CMD ["npx", "tsx", "src/index.ts"]
