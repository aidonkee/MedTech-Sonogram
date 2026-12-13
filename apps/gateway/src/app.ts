import { existsSync } from 'node:fs';
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { HTTPException } from 'hono/http-exception';
import { auth, account, requireUser } from './auth.ts';
import { patient } from './routes/patient.ts';
import { doctor, common } from './routes/doctor.ts';
import { ai } from './ai.ts';
import { mock } from './mock/server.ts';
import { MyDocError } from './mydoc/client.ts';
import { clinics } from './db.ts';
import { env } from './env.ts';

export const app = new Hono();
app.use('*', cors());
app.use('*', logger((s) => console.log(s.replace(/\?.*$/, '')))); // без query-параметров в логах

app.get('/health', (c) => c.json({
  ok: true, clinics: clinics.all().length, mock: env.mock,
  keepAlive: !!process.env.RENDER_EXTERNAL_URL, uptimeMin: Math.round(process.uptime() / 60), // без перезапуска, минут
}));
if (env.mock) app.route('/mock/api', mock);
app.route('/auth', auth);
app.use('/me/*', requireUser).use('/me', requireUser).use('/p/*', requireUser).use('/d/*', requireUser).use('/templates', requireUser).use('/ai/*', requireUser);
app.route('/me', account);
app.route('/p', patient);
app.route('/d', doctor);
app.route('/', common);
app.route('/ai', ai);

// Веб-демо приложения (expo export -p web) с того же адреса, что и API.
if (env.webDir && existsSync(env.webDir)) {
  app.use('*', serveStatic({ root: env.webDir }));
  app.get('*', serveStatic({ path: `${env.webDir}/index.html` }));
}

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof MyDocError) return c.json({ error: err.message }, err.status as 400);
  if ((err as any)?.name === 'ZodError') return c.json({ error: 'Проверьте введённые данные' }, 400);
  console.error(err);
  return c.json({ error: 'Внутренняя ошибка сервера' }, 500);
});
