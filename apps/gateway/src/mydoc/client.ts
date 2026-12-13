import type { Clinic } from '../db.ts';
import { env } from '../env.ts';

export class MyDocError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

type Envelope<T> = { IsSuccess: boolean; Error: string | null; Data: T; Pagination: any };
type Query = Record<string, string | number | undefined>;

// Лимит API: 1 запрос в 2 с на токен → последовательная очередь на каждый токен.
const chains = new Map<string, Promise<unknown>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function enqueue<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (chains.get(key) ?? Promise.resolve()).then(fn, fn);
  const pause = key.startsWith('mock-') ? 0 : env.mydocIntervalMs; // встроенный mock лимита не имеет
  chains.set(key, run.then(() => sleep(pause), () => sleep(pause)));
  return run;
}

const cache = new Map<string, { until: number; value: unknown }>();
export const dropCache = (clinicId: string) => {
  for (const k of cache.keys()) if (k.startsWith(clinicId + ' ')) cache.delete(k);
};

const qs = (q: Query = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Один вызов MyDoc. GET кэшируется на ttl секунд; запись сбрасывает кэш клиники. */
export async function call<T>(
  clinic: Clinic,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  opts: { query?: Query; body?: unknown; ttl?: number } = {},
): Promise<Envelope<T>> {
  const url = clinic.base_url.replace(/\/$/, '') + path + qs(opts.query);
  const key = `${clinic.id} ${url}`;
  const hit = cache.get(key);
  if (method === 'GET' && hit && hit.until > Date.now()) return hit.value as Envelope<T>;

  const send = () =>
    enqueue(clinic.token, async () => {
      const res = await fetch(url, {
        method,
        headers: { Authorization: clinic.token, 'Content-Type': 'application/json' },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: AbortSignal.timeout(20_000), // зависший запрос не блокирует очередь клиники
      }).catch(() => { throw new MyDocError('MyDoc недоступен, попробуйте позже', 503); });
      const json = (await res.json().catch(() => null)) as Envelope<T> | null;
      if (!json) throw new MyDocError(`MyDoc: некорректный ответ (${res.status})`);
      return { status: res.status, json };
    });

  let { status, json } = await send();
  if (!json.IsSuccess && json.Error?.includes('Сервис занят')) ({ status, json } = await send()); // GET_LOCK
  // HTTP 200 + IsSuccess:false — тоже ошибка
  if (!json.IsSuccess) throw new MyDocError(json.Error ?? 'Ошибка MyDoc', status === 200 ? 422 : status === 401 ? 502 : status);

  if (method === 'GET') cache.set(key, { until: Date.now() + (opts.ttl ?? 30) * 1000, value: json });
  else dropCache(clinic.id);
  return json;
}

/** GET со всеми страницами (offset или cursor), не больше 10 страниц. MyDoc отклоняет лишние параметры: page только для offset. */
export async function all<T>(clinic: Clinic, path: string, query: Query = {}, ttl = 30): Promise<T[]> {
  const out: T[] = [];
  let page = 1, cursor: string | undefined;
  for (let i = 0; i < 10; i++) {
    const r = await call<T[]>(clinic, 'GET', path, { query: { ...query, limit: 100, page: page > 1 ? page : undefined, cursor }, ttl });
    out.push(...(r.Data ?? []));
    const p = r.Pagination;
    if (p?.NextCursor && p.HasMore) cursor = p.NextCursor;
    else if (p?.TotalPages && page < p.TotalPages) page++;
    else break;
  }
  return out;
}

export const num = (v: unknown) => Number(v ?? 0);

/** Источник пациента: из настроек клиники, а если не задан (0) — первый из /patientsources подписчика. */
export const sourceId = async (clinic: Clinic) =>
  clinic.source_id || ((await call<{ id: number }[]>(clinic, 'GET', '/patientsources', { ttl: 3600 })).Data[0]?.id ?? 0);
