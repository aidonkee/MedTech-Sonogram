# Шлюз для мобильного приложения. Сборка: docker build -t mydoc .
# Ставятся только зависимости шлюза: Expo-приложение собирается отдельно (APK и Expo Go, см. docs/BUILDS.md).
FROM node:22-slim
WORKDIR /app
COPY apps/gateway/package.json ./
RUN npm install --omit=dev --no-package-lock --no-audit --no-fund
COPY apps/gateway/src src
ENV NODE_ENV=production DB_PATH=/tmp/gateway.db PORT=8787
EXPOSE 8787
CMD ["npx", "tsx", "src/index.ts"]
