import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { env } from './env.ts';
import { seedDemo } from './cli/seed.ts';
import { clinics } from './db.ts';

if (env.mock) seedDemo();
if (env.mydoc) clinics.upsert(env.mydoc);
serve({ fetch: app.fetch, port: env.port, hostname: '0.0.0.0' }, (i) => console.log(`gateway on :${i.port} (mock MyDoc: ${env.mock}, clinics: ${clinics.all().length})`));
