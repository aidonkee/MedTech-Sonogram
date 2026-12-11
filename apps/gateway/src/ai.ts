// Доп. функция: ИИ-помощник протокола. Врач диктует/пишет свободный текст → Claude раскладывает его по полям шаблона.
// В ИИ уходит только текст врача и список полей; приложение не подставляет ФИО, ИИН и телефон пациента.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { env } from './env.ts';
import type { AuthEnv } from './auth.ts';
import { templates } from './templates/index.ts';

const client = env.anthropicKey ? new Anthropic({ apiKey: env.anthropicKey }) : null;

export const ai = new Hono<AuthEnv>()
  .get('/status', (c) => c.json({ enabled: !!client }))
  .post('/fill', zValidator('json', z.object({ templateId: z.string(), text: z.string().min(10).max(8000) })), async (c) => {
    if (!(c.get('links') as { role: string }[]).some((l) => l.role === 'doctor')) throw new HTTPException(403, { message: 'Только для врачей' });
    if (!client) throw new HTTPException(503, { message: 'ИИ-помощник не настроен на сервере' });
    const { templateId, text } = c.req.valid('json');
    const t = templates.find((x) => x.id === templateId);
    if (!t) throw new HTTPException(400, { message: 'Шаблон не найден' });

    const schema = z.object(Object.fromEntries(t.fields.map((f) => [f.id, z.string()])));
    const fields = t.fields.map((f) => `- ${f.id}: ${f.label}${f.options ? ` (одно из: ${f.options.join(', ')})` : ''}`).join('\n');
    const response = await client.beta.messages.parse({
      model: env.aiModel,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: zodOutputFormat(schema) },
      system: 'Ты помогаешь врачу заполнить протокол приёма. Раскладывай текст врача по полям шаблона. ' +
        'Пиши в медицинском стиле на русском, ничего не добавляй от себя и не ставь диагнозов, которых нет в тексте. ' +
        'Если для поля нет данных — верни пустую строку.',
      messages: [{ role: 'user', content: `Шаблон «${t.title}», поля:\n${fields}\n\nТекст врача:\n${text}` }],
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) throw new HTTPException(422, { message: 'ИИ не смог разобрать текст, заполните поля вручную' });
    return c.json({ values: response.parsed_output as Record<string, string> });
  });
