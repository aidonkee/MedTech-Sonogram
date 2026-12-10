// Преобразование сырых ответов MyDoc в контракт приложения (types.ts).
import type { Clinic } from '../db.ts';
import { db } from '../db.ts';
import { all, num } from './client.ts';
import { dateOf, hhmm, today } from '../time.ts';
import { templates } from '../templates/index.ts';
import type { Appointment, MedRecord, PatientProfile } from '../types.ts';

/** Справочники клиники: кэшируются на 10 минут, чтобы не тратить лимит API. */
export async function refs(clinic: Clinic) {
  const [services, users, branches] = [
    await all<any>(clinic, '/services', {}, 600),
    await all<any>(clinic, '/users', {}, 600),
    await all<any>(clinic, '/branches', {}, 600),
  ];
  return {
    service: new Map(services.map((s) => [s.id, s.name as string])),
    user: new Map(users.map((u) => [u.id, u.fullname as string])),
    branch: new Map(branches.map((b) => [b.id, b.name as string])),
    branches: branches.map((b) => ({ id: b.id as number, name: b.name as string })),
  };
}
export type Refs = Awaited<ReturnType<typeof refs>>;

const STATUS: Record<number, string> = { 1: 'Ожидает', 2: 'Состоялась', 3: 'Неявка', 4: 'Подтверждена', 5: 'Оплачена' };

export function appointment(clinic: Clinic, j: any, r: Refs, patientName?: string): Appointment {
  const details = (j.details ?? []).filter((d: any) => d.detail_status !== 0);
  const active = j.rec_status === 1;
  return {
    id: j.id, clinicId: clinic.id, branchId: j.branch_id, branchName: r.branch.get(j.branch_id) ?? '',
    date: dateOf(j.day), timeFrom: hhmm(j.timefrom), timeTo: hhmm(j.timeto),
    doctorId: j.master_id, doctorName: r.user.get(j.master_id) ?? 'Врач',
    services: details.map((d: any) => ({ id: d.service_id, name: r.service.get(d.service_id) ?? 'Услуга' })),
    cost: details.reduce((a: number, d: any) => a + num(d.cost), 0),
    status: j.status, statusText: active ? STATUS[j.status] ?? '' : 'Отменена', active,
    upcoming: active && j.day + j.timeto > Date.now() / 1000, patientId: j.patient_id, patientName,
  };
}

export function profile(p: any, r: Refs): PatientProfile {
  return { id: p.id, fio: p.fio, dob: /^\d\d\.\d\d\.\d{4}$/.test(p.dob) ? p.dob.split('.').reverse().join('-') : p.dob, sex: p.sex, phone: p.phone, iin: p.iin ?? '', branchName: r.branch.get(p.branch_id) ?? '' };
}

/** Медкарта: осмотры из MyDoc + протоколы из outbox шлюза (ожидают метода записи в MyDoc). */
export async function records(clinic: Clinic, patientId: number, r: Refs): Promise<MedRecord[]> {
  // На части подписчиков /patient-seeing отвечает «Ресурс не найден» — тогда показываем только протоколы приложения.
  const seeings = await all<any>(clinic, '/patient-seeing', { patient_id: patientId }, 60).catch(() => []);
  const fromMyDoc: MedRecord[] = seeings.map((s) => ({
    id: `mydoc-${s.id}`, source: 'mydoc', date: dateOf(s.create_date), doctorName: r.user.get(s.user_id) ?? 'Врач',
    branchName: r.branch.get(s.branch_id) ?? '', title: s.details?.[0]?.group_name === 'Жалобы' ? 'Консультация' : 'Осмотр',
    sections: (s.details ?? []).map((d: any) => ({ title: d.group_name, text: String(d.data ?? '') })), pending: false,
  }));
  const local = db.prepare('SELECT * FROM protocols WHERE clinic_id = ? AND patient_id = ?').all(clinic.id, patientId) as any[];
  const fromApp: MedRecord[] = local.map((p) => {
    const t = templates.find((x) => x.id === p.template_id);
    const values = JSON.parse(p.values_json) as Record<string, string>;
    return {
      id: `app-${p.id}`, source: 'app', date: p.updated_at.slice(0, 10), doctorName: r.user.get(p.doctor_id) ?? 'Врач',
      branchName: r.branch.get(p.branch_id) ?? '', title: t?.title ?? 'Протокол', appointmentId: p.appointment_id,
      sections: (t?.fields ?? []).filter((f) => values[f.id]).map((f) => ({ title: f.label, text: values[f.id] })),
      pending: p.status === 'pending',
    };
  });
  return [...fromApp, ...fromMyDoc].sort((a, b) => b.date.localeCompare(a.date));
}

export const isFuture = (date: string) => date >= today();
