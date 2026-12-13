import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { access, type AuthEnv } from '../auth.ts';
import { db } from '../db.ts';
import { all, call, num, sourceId } from '../mydoc/client.ts';
import { appointment, profile, records, refs } from '../mydoc/mappers.ts';
import { dateOf, hhmm } from '../time.ts';
import type { BookingService, Notice, Payment, Slots, Staff } from '../types.ts';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^\d{2}:\d{2}$/);
const booking = z.object({ branchId: z.coerce.number(), serviceId: z.coerce.number(), staffId: z.coerce.number(), date, time });

/** Шаг слотов: окна MyDoc → время начала каждые 15 минут, если услуга помещается в окно. */
const startTimes = (slots: { from: number; to: number }[], duration: number) =>
  slots.flatMap(({ from, to }) => {
    const out: string[] = [];
    for (let t = Math.ceil(from / 900) * 900; t + duration <= to; t += 900) out.push(hhmm(t));
    return out;
  });

/** Неповторяемые запросы: ответ сохраняется по Idempotency-Key на сутки. */
async function once<T>(userId: number, header: string | undefined, fn: () => Promise<T>): Promise<T> {
  if (!header) return fn();
  const key = `${userId}:${header}`;
  const hit = db.prepare('SELECT response FROM idempotency WHERE key = ?').get(key) as { response: string } | undefined;
  if (hit) return JSON.parse(hit.response);
  const res = await fn();
  db.prepare('INSERT OR REPLACE INTO idempotency VALUES (?, ?, ?)').run(key, JSON.stringify(res), Date.now());
  return res;
}

async function ownAppointment(c: any, id: number) {
  const { clinic, id: patientId } = access(c, 'patient');
  const [j] = await all<any>(clinic, '/journal', { id }, 5);
  if (!j || j.patient_id !== patientId) throw new HTTPException(404, { message: 'Запись не найдена' });
  return { clinic, j };
}

export const patient = new Hono<AuthEnv>()
  .get('/:clinicId/profile', async (c) => {
    const { clinic, id } = access(c, 'patient');
    const [p] = await all<any>(clinic, '/patients', { id }, 300);
    return c.json(profile(p, await refs(clinic)));
  })
  .get('/:clinicId/branches', async (c) => c.json((await refs(access(c, 'patient').clinic)).branches))
  .get('/:clinicId/booking/services', zValidator('query', z.object({ branchId: z.coerce.number() })), async (c) => {
    const { clinic } = access(c, 'patient');
    const branchId = c.req.valid('query').branchId;
    const r = await call<any>(clinic, 'GET', '/bookingservices', { query: { branch_id: branchId }, ttl: 60 });
    let { categories, services } = r.Data;
    if (!services.length) { // свободных окон нет — показываем каталог услуг филиала, чтобы было видно, на что можно записаться
      categories = await all<any>(clinic, '/servicecategories', { branch_id: branchId }, 600);
      services = (await all<any>(clinic, '/services', { branch_id: branchId, status: 1 }, 600)).filter((s) => s.isonline === 1);
    }
    const cats = new Map<number, string>(categories.map((k: any) => [k.id, k.name]));
    return c.json<BookingService[]>(services.map((s: any) => ({
      id: s.id, name: s.name, category: cats.get(s.cat_id) ?? '', cost: num(s.minCost ?? s.cost), duration: s.duration, firstDate: s.first_date ?? null,
    })));
  })
  .get('/:clinicId/booking/staff', zValidator('query', z.object({ branchId: z.coerce.number(), serviceId: z.coerce.number() })), async (c) => {
    const { clinic } = access(c, 'patient');
    const q = c.req.valid('query');
    const r = await call<any[]>(clinic, 'GET', '/bookingstaff', { query: { branch_id: q.branchId, service_ids: q.serviceId }, ttl: 60 });
    return c.json<Staff[]>(r.Data.map((s) => ({ id: s.id, name: s.fullname, position: s.position ?? '', cost: s.cost, duration: s.duration })));
  })
  .get('/:clinicId/booking/slots', zValidator('query', booking.omit({ time: true }).extend({ date: date.optional() })), async (c) => {
    const { clinic } = access(c, 'patient');
    const q = c.req.valid('query');
    const r = await call<any>(clinic, 'GET', '/bookingavailability', {
      query: { branch_id: q.branchId, service_ids: q.serviceId, staff_id: q.staffId, datetime: q.date }, ttl: 15,
    });
    return c.json<Slots>({ date: r.Data.date, dates: r.Data.available_dates ?? [], times: startTimes(r.Data.slots ?? [], r.Data.min_duration ?? 900) });
  })
  .post('/:clinicId/appointments', zValidator('json', booking), async (c) => {
    const { clinic, id } = access(c, 'patient');
    const b = c.req.valid('json');
    const res = await once(c.var.user.id, c.req.header('Idempotency-Key'), async () => (await call<any>(clinic, 'POST', '/appointments', {
      body: { branch_id: b.branchId, master_id: b.staffId, service_ids: String(b.serviceId), day: b.date, time_from: b.time,
        country_id: clinic.country_id, source: await sourceId(clinic), cl_id: id },
    })).Data);
    return c.json({ id: res.id as number });
  })
  .get('/:clinicId/appointments', async (c) => {
    const { clinic, id } = access(c, 'patient');
    const [list, r] = [await all<any>(clinic, '/journal', { patient_id: id }, 15), await refs(clinic)];
    return c.json(list.map((j) => appointment(clinic, j, r)).sort((a, b) => (b.date + b.timeFrom).localeCompare(a.date + a.timeFrom)));
  })
  .delete('/:clinicId/appointments/:id', async (c) => {
    const { clinic, j } = await ownAppointment(c, +c.req.param('id'));
    await call(clinic, 'DELETE', `/appointments/${j.id}`, { query: { branch_id: j.branch_id, comment: 'Отменено пациентом в приложении' } });
    return c.json({ ok: true });
  })
  .patch('/:clinicId/appointments/:id', zValidator('json', z.object({ date, time, staffId: z.coerce.number() })), async (c) => {
    const { clinic, j } = await ownAppointment(c, +c.req.param('id'));
    const b = c.req.valid('json');
    const services = j.details.filter((d: any) => d.detail_status !== 0).map((d: any) => d.service_id).join(',');
    await call(clinic, 'PATCH', `/appointments/${j.id}`, { body: { day: b.date, time_from: b.time, master_id: b.staffId, service_ids: services } });
    return c.json({ ok: true });
  })
  .get('/:clinicId/records', async (c) => {
    const { clinic, id } = access(c, 'patient');
    return c.json(await records(clinic, id, await refs(clinic)));
  })
  .get('/:clinicId/payments', async (c) => {
    const { clinic, id } = access(c, 'patient');
    const payments = await all<any>(clinic, '/journalpayments', { client_id: id, status: 1 }, 60);
    const checks = await all<any>(clinic, '/paymentchecks', { patient_id: id }, 60);
    const url = new Map(checks.map((k) => [k.id, k.url as string]));
    return c.json<Payment[]>(payments.map((p) => ({
      id: p.id, date: dateOf(p.date), amount: num(p.money), appointmentId: p.record_id,
      kind: p.operation_type === 'refund' ? 'Возврат' : 'Оплата', checkUrl: url.get(p.check_id) ?? null,
    })).sort((a, b) => b.date.localeCompare(a.date)));
  })
  .get('/:clinicId/notifications', async (c) => {
    const { clinic, id } = access(c, 'patient');
    const from = Math.floor(Date.now() / 1000) - 30 * 86400;
    const log = await all<any>(clinic, '/journaldatalog', { operation_date_from: from }, 60);
    return c.json(notices(log.filter((l) => +logData(l).v1 === id)));
  });

const VERB: Record<number, string> = { 14: 'Создана запись', 15: 'Запись изменена', 16: 'Запись отменена' };
/** data в /journaldatalog приходит JSON-строкой (в документации — массивом). */
export const logData = (l: any): Record<string, any> => {
  try { return (typeof l.data === 'string' ? JSON.parse(l.data) : Array.isArray(l.data) ? l.data[0] : l.data) ?? {}; } catch { return {}; }
};
export const notices = (log: any[]): Notice[] =>
  log.filter((l) => Number(logData(l).v2) > 0).map((l) => {
    const d = logData(l);
    return { id: l.id, appointmentId: l.jr_id, date: dateOf(l.operation_date), text: `${VERB[l.operation_type] ?? "Изменение записи"}: ${dateOf(+d.v2).split("-").reverse().join(".")} в ${hhmm(+d.v3 || 0)}` };
  }).reverse();
