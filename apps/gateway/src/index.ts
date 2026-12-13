import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { env } from './env.ts';
import { seedDemo } from './cli/seed.ts';
import { clinics } from './db.ts';
import { refs } from './mydoc/mappers.ts';
import { patients } from './routes/doctor.ts';

if (env.mock) seedDemo();
if (env.mydoc) clinics.upsert(env.mydoc);
serve({ fetch: app.fetch, port: env.port, hostname: '0.0.0.0' }, (i) => console.log(`gateway on :${i.port} (mock MyDoc: ${env.mock}, clinics: ${clinics.all().length})`));

// Render (free) усыпляет сервис через 15 минут без входящих запросов, а при перезапуске теряет /tmp.
// Запрос к своему публичному адресу каждые 9 минут держит сервис включённым, заодно обновляем кэш справочников.
const self = process.env.RENDER_EXTERNAL_URL;
const warm = () => clinics.all().forEach((c) => refs(c).then(() => patients(c)).catch(() => {}));
setTimeout(warm, 5000);
setInterval(() => {
  if (self) fetch(`${self}/health`).catch(() => {});
  warm();
}, 9 * 60e3);
