export const env = {
  port: Number(process.env.PORT ?? 8787),
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8787}`,
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  dbPath: process.env.DB_PATH ?? 'gateway.db',
  mydocIntervalMs: Number(process.env.MYDOC_INTERVAL_MS ?? 2000),
  mock: process.env.MOCK_MYDOC !== '0', // встроенный mock MyDoc на /mock/api
  demo: process.env.DEMO_MODE !== '0', // OTP-код возвращается в ответе, если нет Green API
  greenApi: process.env.GREEN_API_URL, // https://api.green-api.com/waInstance{id}/sendMessage/{token}
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  aiModel: process.env.AI_MODEL ?? 'claude-opus-5-5',
};
