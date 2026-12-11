function fail(name: string): never {
  throw new Error(`${name} is required in production`);
}

export const env = {
  port: Number(process.env.PORT ?? 8787),
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8787}`,
  jwtSecret: process.env.JWT_SECRET ?? (process.env.NODE_ENV === 'production' ? fail('JWT_SECRET') : 'dev-only-secret-change-me'),
  dbPath: process.env.DB_PATH ?? 'gateway.db',
  mydocIntervalMs: Number(process.env.MYDOC_INTERVAL_MS ?? 2000),
  mock: process.env.MOCK_MYDOC !== '0', // встроенный mock MyDoc на /mock/api
  // OTP-код возвращается в ответе, если нет Green API. В production только явно (DEMO_MODE=1) и только на тестовых данных:
  // с реальными пациентами это вход под любым номером.
  demo: process.env.DEMO_MODE ? process.env.DEMO_MODE === '1' : process.env.NODE_ENV !== 'production',
  greenApi: process.env.GREEN_API_URL, // https://api.green-api.com/waInstance{id}/sendMessage/{token}
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  webDir: process.env.WEB_DIR, // папка веб-сборки приложения
  // Клиника из переменных окружения: на хостингах без диска база шлюза стирается при рестарте, а токен должен остаться.
  mydoc: process.env.MYDOC_TOKEN ? {
    id: process.env.MYDOC_CLINIC_ID ?? 'mydoc', name: process.env.MYDOC_CLINIC_NAME ?? 'Клиника MyDoc', token: process.env.MYDOC_TOKEN,
    base_url: process.env.MYDOC_BASE_URL ?? 'https://api.my-doc.kz/api', country_id: Number(process.env.MYDOC_COUNTRY_ID ?? 1), source_id: Number(process.env.MYDOC_SOURCE_ID ?? 1),
  } : null,
  aiModel: process.env.AI_MODEL ?? 'claude-opus-5-5',
};
