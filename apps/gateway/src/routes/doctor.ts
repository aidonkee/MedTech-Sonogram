import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { access, type AuthEnv } from '../auth.ts';
import { db, digits, type Clinic } from '../db.ts';
import { all, call } from '../mydoc/client.ts';
import { appointment, profile, records, refs } from '../mydoc/mappers.ts';
import { dayStart, hhmm, stamp, today } from '../time.ts';
import { templates } from '../templates/index.ts';
import { logData, notices } from './patient.ts';
import type { PatientCard, Protocol, ScheduleDay } from '../types.ts';

/** Филиалы врача в MyDoc: должности сотрудника и филиалы, где он принимает по записи (должность бывает указана не везде). */
async function branchesOf(clinic: Clinic, doctorId: number) {
  const own = new Set((await all<any>(clinic, '/userpositions', { user_id: doctorId }, 600)).map((p) => p.branch_id as number));
  for (const b of (await refs(clinic)).branches) {
    if (own.has(b.id)) continue;
    const staff = await call<any[]>(clinic, 'GET', '/bookingstaff', { query: { branch_id: b.id }, ttl: 600 }).catch(() => null);
    if (staff?.Data.some((s) => s.id === doctorId)) own.add(b.id);
  }
  return own;
}

/** Пациент по id: из общего списка клиники (один запрос на 100 карт, кэш 10 минут), новых — отдельным запросом. */
export const patients = (clinic: Clinic) => all<any>(clinic, '/patients', {}, 600);
const patientById = async (clinic: Clinic, id: number) =>
  (await patients(clinic)).find((p) => p.id === id) ?? (await all<any>(clinic, '/patients', { id }, 300))[0];

/** Карточку видно, если пациент прикреплён к филиалу врача или записан к этому врачу. */
async function canSee(clinic: Clinic, doctorId: number, p: any) {
  if (!p) return false;
  if ((await branchesOf(clinic, doctorId)).has(p.branch_id)) return true;
  return (await all<any>(clinic, '/journal', { patient_id: p.id, master_id: doctorId }, 30)).length > 0;
}

const protocolBody = z.object({
  patientId: z.number(), appointmentId: z.number().nullable().optional(), templateId: z.string(),
  values: z.record(z.string(), z.string()),
});

function checkRequired(templateId: string, values: Record<string, string>) {
  const t = templates.find((x) => x.id === templateId);
  if (!t) throw new HTTPException(400, { message: 'Шаблон не найден' });
  const missing = t.fields.filter((f) => f.required && !values[f.id]?.trim()).map((f) => f.label);
  if (missing.length) throw new HTTPException(400, { message: `Заполните: ${missing.join(', ')}` });
}

const toProtocol = (p: any): Protocol => ({
  id: p.id, templateId: p.template_id, patientId: p.patient_id, appointmentId: p.appointment_id, values: JSON.parse(p.values_json), status: p.status,
});

export const doctor = new Hono<AuthEnv>()
  .get('/:clinicId/branches', async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const own = await branchesOf(clinic, id);
    return c.json((await refs(clinic)).branches.filter((b) => own.has(b.id)));
  })
  .get('/:clinicId/schedule', zValidator('query', z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), branchId: z.coerce.number().optional() })), async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const { date = today(), branchId } = c.req.valid('query');
    const own = await branchesOf(clinic, id);
    if (branchId && !own.has(branchId)) throw new HTTPException(403, { message: 'Нет доступа к филиалу' });
    const r = await refs(clinic);
    const work = (await all<any>(clinic, '/worktime', { doc_id: id, day: dayStart(date) }, 300))
      .filter((w) => own.has(w.branch_id) && (!branchId || w.branch_id === branchId))
      .map((w) => ({ branchId: w.branch_id, branchName: r.branch.get(w.branch_id) ?? '', from: hhmm(w.time_from), to: hhmm(w.time_to) }));
    const journal = (await all<any>(clinic, '/journal', { master_id: id, day: date }, 15))
      .filter((j) => j.rec_status === 1 && own.has(j.branch_id) && (!branchId || j.branch_id === branchId));
    const appointments = [];
    for (const j of journal) appointments.push(appointment(clinic, j, r, (await patientById(clinic, j.patient_id))?.fio));
    appointments.sort((a, b) => a.timeFrom.localeCompare(b.timeFrom));
    return c.json<ScheduleDay>({ date, work, appointments });
  })
  .get('/:clinicId/patients', zValidator('query', z.object({ q: z.string().min(2) })), async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const q = c.req.valid('query').q.trim(), d = digits(q);
    const query = /^\d{12}$/.test(d) && d === q.replace(/\s/g, '') ? { iin: d } : d.length >= 5 ? { phone: d } : { fio: q };
    const own = await branchesOf(clinic, id), r = await refs(clinic);
    const found = (await all<any>(clinic, '/patients', query, 30)).filter((p) => own.has(p.branch_id));
    return c.json(found.slice(0, 30).map((p) => profile(p, r)));
  })
  .get('/:clinicId/patients/:patientId', async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const p = await patientById(clinic, +c.req.param('patientId'));
    if (!(await canSee(clinic, id, p))) throw new HTTPException(404, { message: 'Пациент не найден или нет доступа' });
    const r = await refs(clinic);
    const visits = (await all<any>(clinic, '/journal', { patient_id: p.id }, 15)).map((j) => appointment(clinic, j, r, p.fio))
      .sort((a, b) => (b.date + b.timeFrom).localeCompare(a.date + a.timeFrom));
    return c.json<PatientCard>({ ...profile(p, r), appointments: visits, records: await records(clinic, p.id, r) });
  })
  .get('/:clinicId/protocols/:id', (c) => {
    const { clinic, id } = access(c, 'doctor');
    const p = db.prepare('SELECT * FROM protocols WHERE id = ? AND clinic_id = ? AND doctor_id = ?').get(+c.req.param('id'), clinic.id, id);
    if (!p) throw new HTTPException(404, { message: 'Протокол не найден' });
    return c.json(toProtocol(p));
  })
  .post('/:clinicId/protocols', zValidator('json', protocolBody), async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const b = c.req.valid('json');
    const p = await patientById(clinic, b.patientId);
    if (!(await canSee(clinic, id, p))) throw new HTTPException(404, { message: 'Пациент не найден или нет доступа' });
    checkRequired(b.templateId, b.values);
    // В API MyDoc нет метода записи осмотра: протокол сохраняется в outbox со статусом pending (docs/QUESTIONS.md, вопрос 5).
    const row = db.prepare(`INSERT INTO protocols (clinic_id, branch_id, doctor_id, patient_id, appointment_id, template_id, values_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`).get(clinic.id, p.branch_id, id, p.id, b.appointmentId ?? null, b.templateId, JSON.stringify(b.values), stamp(), stamp());
    return c.json(toProtocol(row));
  })
  .put('/:clinicId/protocols/:id', zValidator('json', protocolBody.pick({ values: true, templateId: true })), (c) => {
    const { clinic, id } = access(c, 'doctor');
    const b = c.req.valid('json');
    checkRequired(b.templateId, b.values);
    const row = db.prepare('UPDATE protocols SET template_id = ?, values_json = ?, updated_at = ? WHERE id = ? AND clinic_id = ? AND doctor_id = ? RETURNING *')
      .get(b.templateId, JSON.stringify(b.values), stamp(), +c.req.param('id'), clinic.id, id);
    if (!row) throw new HTTPException(404, { message: 'Протокол не найден' });
    return c.json(toProtocol(row));
  })
  .get('/:clinicId/notifications', async (c) => {
    const { clinic, id } = access(c, 'doctor');
    const log = await all<any>(clinic, '/journaldatalog', { operation_date_from: Math.floor(Date.now() / 1000) - 7 * 86400 }, 60);
    return c.json(notices(log.filter((l) => +logData(l).v8 === id)));
  });

export const common = new Hono().get('/templates', (c) => c.json(templates));
