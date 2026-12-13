// Mock MyDoc API: тот же контракт, что https://api.my-doc.kz/api/ (конверт, пагинация, ошибки).
// Нужен до получения токенов и как запасной вариант демо. Состояние в памяти, сбрасывается при рестарте.
import { Hono, type Context } from 'hono';
import { clinicA, clinicB, type Sub } from './data.ts';
import { addDays, dateOf, dayStart, hhmm, secOf, stamp, today } from '../time.ts';

export const MOCK_TOKENS = { a: 'mock-clinic-a', b: 'mock-clinic-b' };
const subs: Record<string, Sub> = {};
let built = '';
/** Демо-данные строятся от сегодняшней даты и пересоздаются каждый день, чтобы «сегодня» и будущие окна не устаревали. */
const fresh = () => {
  if (built !== today()) {
    built = today();
    subs[MOCK_TOKENS.a] = clinicA();
    subs[MOCK_TOKENS.b] = clinicB();
  }
  return subs;
};

const ok = (c: Context, Data: unknown, Pagination: unknown = null) => c.json({ IsSuccess: true, Error: null, Data, Pagination });
const fail = (c: Context, Error: string, status = 200) => c.json({ IsSuccess: false, Error, Data: null, Pagination: null }, status as 200);
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

const LIKE = new Set(['fio', 'name', 'fullname', 'username']);
function filter(rows: any[], q: Record<string, string>) {
  return rows.filter((r) => Object.entries(q).every(([k, v]) => {
    if (['page', 'limit', 'cursor'].includes(k) || v === '') return true;
    if (k === 'phone') return digits(r.phone).includes(digits(v));
    if (k === 'last_update_time') return r.last_update_time >= v;
    if (k === 'day') return r.day === (/^\d+$/.test(v) ? dayStart(dateOf(+v)) : dayStart(v));
    if (!(k in r)) return true;
    return LIKE.has(k) ? String(r[k]).toLowerCase().includes(v.toLowerCase()) : String(r[k]) === v;
  }));
}

function page(c: Context, rows: any[], cursorMode: boolean) {
  const q = c.req.query();
  const limit = Math.min(+(q.limit ?? 50) || 50, 100);
  if (cursorMode) {
    const start = +(q.cursor ?? 0);
    const next = start + limit < rows.length ? String(start + limit) : null;
    return ok(c, rows.slice(start, start + limit), { Limit: limit, TotalCount: rows.length, NextCursor: next, HasMore: !!next });
  }
  const p = Math.max(+(q.page ?? 1) || 1, 1);
  return ok(c, rows.slice((p - 1) * limit, p * limit), { TotalCount: rows.length, Page: p, Limit: limit, TotalPages: Math.ceil(rows.length / limit) });
}

// --- расписание ---
const active = (s: Sub, master: number, date: string, exceptId?: number) =>
  s.journal.filter((j) => j.master_id === master && j.rec_status === 1 && j.day === dayStart(date) && j.id !== exceptId);

/** Свободные окна мастера в филиале на день, в секундах от начала суток. */
function windows(s: Sub, master: number, branch: number, date: string, exceptId?: number) {
  const base = dayStart(date);
  const nowSec = date === today() ? Math.ceil((Date.now() / 1000 - base) / 300) * 300 : 0;
  const busy = active(s, master, date, exceptId).map((j) => [j.timefrom, j.timeto]).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const w of s.worktime.filter((w) => w.doc_id === master && w.branch_id === branch && w.day === base)) {
    let from = Math.max(w.time_from, nowSec);
    const to = w.time_to;
    for (const [bf, bt] of busy) {
      if (bt <= from || bf >= to) continue;
      if (bf > from) out.push([from, bf]);
      from = Math.max(from, bt);
    }
    if (from < to) out.push([from, to]);
  }
  return out;
}

const staffIn = (s: Sub, branch: number) => [...new Set(s.userpositions.filter((u) => u.branch_id === branch).map((u) => u.user_id))];
const provides = (s: Sub, master: number, ids: number[]) => ids.every((id) => s.staffServices[master]?.includes(id));
const servicesOf = (s: Sub, ids: number[]) => s.services.filter((x) => ids.includes(x.id));
const duration = (s: Sub, ids: number[]) => servicesOf(s, ids).reduce((a, x) => a + x.duration, 0);
const days = () => Array.from({ length: 14 }, (_, i) => addDays(today(), i));
const ids = (csv?: string) => (csv ?? '').split(',').filter(Boolean).map(Number);
const fits = (w: [number, number][], from: number, dur: number) => w.some(([a, b]) => a <= from && from + dur <= b);

function log(s: Sub, j: any, operation_type: number) {
  s.journaldatalog.push({
    id: s.journaldatalog.length + 1, jr_id: j.id, author_id: 0, operation_type, operation_date: Math.floor(Date.now() / 1000), branch_id: j.branch_id,
    // В реальном API data — JSON-строка, v1 бывает строкой
    data: JSON.stringify({ v1: String(j.patient_id), v2: j.day, v3: j.timefrom, v4: j.timeto, v5: j.timeto - j.timefrom, v6: j.comment, v7: 'ffffff', v8: j.master_id, v9: j.status, v10: 1, v11: '' }),
  });
}

export const mock = new Hono<{ Variables: { s: Sub } }>();

mock.use('*', async (c, next) => {
  const s = fresh()[c.req.header('Authorization') ?? ''];
  if (!s) return fail(c, c.req.header('Authorization') ? 'Неверный токен' : 'Отсутствует обязательный заголовок Authorization', 401);
  c.set('s', s);
  await next();
});

const OFFSET = ['branches', 'patientsources', 'services', 'servicecategories', 'worktime', 'users', 'positions', 'userpositions', 'paymentchecks', 'countries'] as const;
const CURSOR = ['patients', 'patient-seeing', 'journal', 'journaldatalog', 'journalpayments'] as const;
for (const name of OFFSET) mock.get(`/${name}`, (c) => page(c, filter((c.var.s as any)[name], c.req.query() as Record<string, string>), false));
for (const name of CURSOR) mock.get(`/${name}`, (c) => c.req.query('page') ? fail(c, "Неизвестные параметры запроса: 'page'.", 400) : page(c, filter((c.var.s as any)[name], c.req.query() as Record<string, string>), true));
mock.get('/branches/:id', (c) => {
  const b = c.var.s.branches.find((x) => x.id === +c.req.param('id'));
  return b ? ok(c, b) : fail(c, `Данные по фильтру [${c.req.param('id')}] не найдены или у вас нет прав на их просмотр.`, 404);
});

mock.get('/bookingservices', (c) => {
  const s = c.var.s, branch = +c.req.query('branch_id')!, staff = c.req.query('staff_id');
  if (!branch) return fail(c, 'branch_id обязателен.', 400);
  const masters = staffIn(s, branch).filter((m) => !staff || m === +staff);
  const services = s.services.filter((x) => x.branch_id === branch && x.status === 1 && x.isonline === 1)
    .filter((x) => !c.req.query('service_ids') || ids(c.req.query('service_ids')).includes(x.id))
    .map((x) => {
      const free = masters.filter((m) => provides(s, m, [x.id])).flatMap((m) => days().map((d) => ({ d, w: windows(s, m, branch, d).filter(([a, b]) => b - a >= x.duration) })));
      const withSlots = free.filter((f) => f.w.length);
      return { id: x.id, cat_id: x.cat_id, branch_id: branch, name: x.name, cost: +x.cost, minCost: +x.cost, maxCost: +x.cost, duration: x.duration, isonline: 1, status: 1,
        slots_count: withSlots.reduce((a, f) => a + f.w.length, 0), max_window: Math.max(0, ...withSlots.flatMap((f) => f.w.map(([a, b]) => b - a))),
        first_date: withSlots.map((f) => f.d).sort()[0] };
    }).filter((x) => x.slots_count > 0);
  const cats = s.servicecategories.filter((k) => services.some((x) => x.cat_id === k.id));
  return ok(c, { categories: cats, services });
});

mock.get('/bookingstaff', (c) => {
  const s = c.var.s, branch = +c.req.query('branch_id')!, svc = ids(c.req.query('service_ids'));
  if (!branch) return fail(c, 'branch_id обязателен.', 400);
  const dur = svc.length ? duration(s, svc) : 0;
  const staff = staffIn(s, branch).filter((m) => provides(s, m, svc))
    .filter((m) => days().some((d) => windows(s, m, branch, d).some(([a, b]) => b - a >= dur)))
    .map((m) => {
      const u = s.users.find((x) => x.id === m)!;
      const pos = s.userpositions.filter((p) => p.user_id === m).map((p) => s.positions.find((x) => String(x.id) === p.pos_id)?.name);
      return { id: m, fullname: u.fullname, position: [...new Set(pos)].join(' - '), photo: null, reviews_count: 0, rating: null,
        duration: svc.length ? dur : null, cost: svc.length ? servicesOf(s, svc).reduce((a, x) => a + +x.cost, 0) : null, sort: null };
    });
  return ok(c, staff);
});

mock.get('/bookingavailability', (c) => {
  const s = c.var.s, q = c.req.query() as Record<string, string>, branch = +q.branch_id, staff = +q.staff_id, svc = ids(q.service_ids);
  if (!branch || !staff || !svc.length) return fail(c, 'branch_id, service_ids и staff_id обязательны.', 400);
  if (q.datetime && !/^\d{4}-\d{2}-\d{2}$/.test(q.datetime)) return fail(c, 'datetime должен быть в формате YYYY-MM-DD.');
  const dur = duration(s, svc);
  const available = days().filter((d) => windows(s, staff, branch, d).some(([a, b]) => b - a >= dur));
  const date = q.datetime ?? available[0] ?? null;
  const slots = date ? windows(s, staff, branch, date).filter(([a, b]) => b - a >= dur).map(([from, to]) => ({ from, to, from_time: hhmm(from), to_time: hhmm(to) })) : [];
  return ok(c, { date, date_ts: date ? dayStart(date) : null, master_id: staff, service_ids: svc, min_duration: dur, slots, available_dates: available });
});

mock.post('/patients', async (c) => {
  const s = c.var.s, b = await c.req.json<any>();
  const exists = s.patients.find((p) => p.iin && p.iin === b.cl_iin);
  if (exists) return ok(c, { id: exists.id });
  const p = { ...s.patients[0], id: Math.max(...s.patients.map((x) => x.id)) + 1, branch_id: +b.branch_id, fio: b.cl_name,
    dob: String(b.cl_dob), sex: +b.cl_sex, phone: digits(b.cl_phone), iin: b.cl_iin ?? '', last_update_time: stamp() };
  s.patients.push(p);
  return ok(c, { id: p.id });
});

async function place(c: Context<{ Variables: { s: Sub } }>, b: any, existing?: any) {
  const s = c.var.s, svc = ids(String(b.service_ids)), master = +b.master_id;
  const branch = existing?.branch_id ?? +b.branch_id;
  if (!provides(s, master, svc) || servicesOf(s, svc).some((x) => x.branch_id !== branch)) return fail(c, 'Одна или несколько услуг недоступны для выбранного мастера/филиала.');
  const dur = duration(s, svc), from = secOf(b.time_from);
  if (!fits(windows(s, master, branch, b.day, existing?.id), from, dur)) {
    const anyWork = s.worktime.some((w) => w.doc_id === master && w.day === dayStart(b.day));
    return fail(c, anyWork ? 'Выбранное время уже занято. Выберите другое.' : 'Выбранное время недоступно (нет подходящего окна).');
  }
  return { svc, dur, from, branch, master };
}

mock.post('/appointments', async (c) => {
  const s = c.var.s, b = await c.req.json<any>();
  for (const k of ['branch_id', 'master_id', 'service_ids', 'day', 'time_from', 'country_id', 'source'])
    if (b[k] === undefined || b[k] === '') return fail(c, `Отсутствуют обязательные параметры: ${k}`, 400);
  let patient = b.cl_id ? s.patients.find((p) => p.id === +b.cl_id) : s.patients.find((p) => p.iin === b.cl_iin);
  if (b.cl_id && !patient) return fail(c, `Пациент с ID [${b.cl_id}] не найден или нет прав на его просмотр.`);
  if (patient && !patient.online_access) return fail(c, 'У пациента нет доступа к онлайн-записи. Обратитесь к администратору.');
  const r = await place(c, b);
  if (r instanceof Response) return r;
  const isNew = !patient;
  if (!patient) {
    patient = { ...s.patients[0], id: Math.max(...s.patients.map((x) => x.id)) + 1, branch_id: r.branch, fio: b.cl_name,
      dob: String(b.cl_dob), sex: +b.cl_sex, phone: digits(b.cl_phone), iin: b.cl_iin ?? '', last_update_time: stamp() };
    s.patients.push(patient);
  }
  const id = Math.max(0, ...s.journal.map((j) => j.id)) + 1, timefrom = r.from;
  const j = { id, patient_id: patient.id, dateadd: Math.floor(Date.now() / 1000), day: dayStart(b.day), timefrom, timeto: timefrom + r.dur,
    send_notice: 1, comment: 'Api', master_id: r.master, status: 1, rec_status: 1, token: `tok${id}`, branch_id: r.branch, 'reg_from ': +b.source, last_update_time: stamp(),
    details: servicesOf(s, r.svc).map((x, i) => ({ detail_id: id * 10 + i, service_id: x.id, cost: +x.cost, serv_cost: +x.cost, sal_value: 0, duration: x.duration, detail_status: 1 })) };
  s.journal.push(j);
  log(s, j, 14);
  return ok(c, { id, token: j.token, day: b.day, time_from: hhmm(r.from), time_to: hhmm(r.from + r.dur), master_id: r.master, patient_id: patient.id,
    is_new_patient: isNew, total_cost: j.details.reduce((a, d) => a + d.cost, 0), duration: r.dur });
});

mock.delete('/appointments/:id', (c) => {
  const s = c.var.s, j = s.journal.find((x) => x.id === +c.req.param('id'));
  if (!j) return fail(c, `Запись с ID [${c.req.param('id')}] не найдена или нет прав на её отмену.`, 404);
  if (j.rec_status === 1) {
    Object.assign(j, { rec_status: 0, last_update_time: stamp(), comment: c.req.query('comment') ?? j.comment, calling_res: c.req.query('calling_res') ?? null });
    log(s, j, 16);
  }
  return ok(c, { id: j.id, status: 0, calling_res: (j as any).calling_res ?? null, comment: j.comment || null, cancelled_at: j.last_update_time });
});

mock.patch('/appointments/:id', async (c) => {
  const s = c.var.s, b = await c.req.json<any>(), j = s.journal.find((x) => x.id === +c.req.param('id'));
  if (!j) return fail(c, `Запись с ID [${c.req.param('id')}] не найдена или нет прав на её просмотр.`, 404);
  if (j.rec_status === 0) return fail(c, 'Запись отменена, перенос невозможен.');
  const r = await place(c, b, j);
  if (r instanceof Response) return r;
  const old = { day: dateOf(j.day), time_from: hhmm(j.timefrom), master_id: j.master_id };
  const timefrom = r.from;
  Object.assign(j, { day: dayStart(b.day), timefrom, timeto: timefrom + r.dur, master_id: r.master, last_update_time: stamp(),
    details: servicesOf(s, r.svc).map((x, i) => ({ detail_id: j.id * 10 + i, service_id: x.id, cost: +x.cost, serv_cost: +x.cost, sal_value: 0, duration: x.duration, detail_status: 1 })) });
  log(s, j, 15);
  return ok(c, { id: j.id, day: b.day, time_from: hhmm(r.from), time_to: hhmm(r.from + r.dur), master_id: r.master, patient_id: j.patient_id,
    duration: r.dur, total_cost: j.details.reduce((a, d) => a + d.cost, 0), updated_at: j.last_update_time, old });
});
