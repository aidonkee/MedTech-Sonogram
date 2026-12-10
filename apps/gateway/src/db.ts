import Database from 'better-sqlite3';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env.ts';

export const db = new Database(env.dbPath);
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, base_url TEXT NOT NULL, token TEXT NOT NULL,
  country_id INTEGER NOT NULL DEFAULT 1, source_id INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT, password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- привязка человека к карточке/сотруднику MyDoc в конкретной клинике
CREATE TABLE IF NOT EXISTS links (
  user_id INTEGER NOT NULL REFERENCES users(id), clinic_id TEXT NOT NULL REFERENCES clinics(id),
  role TEXT NOT NULL CHECK (role IN ('patient','doctor')), mydoc_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, clinic_id, role)
);
CREATE TABLE IF NOT EXISTS otp (phone TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0);
-- outbox протоколов: в API MyDoc нет метода записи осмотра (см. docs/QUESTIONS.md, вопрос 5)
CREATE TABLE IF NOT EXISTS protocols (
  id INTEGER PRIMARY KEY, clinic_id TEXT NOT NULL, branch_id INTEGER, doctor_id INTEGER NOT NULL, patient_id INTEGER NOT NULL,
  appointment_id INTEGER, template_id TEXT NOT NULL, values_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS protocols_patient ON protocols(clinic_id, patient_id);
CREATE TABLE IF NOT EXISTS idempotency (key TEXT PRIMARY KEY, response TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_tokens (user_id INTEGER NOT NULL, token TEXT PRIMARY KEY);
`);

export type Clinic = { id: string; name: string; base_url: string; token: string; country_id: number; source_id: number };
export type Link = { clinic_id: string; role: 'patient' | 'doctor'; mydoc_id: number };

export const clinics = {
  all: () => db.prepare('SELECT * FROM clinics ORDER BY name').all() as Clinic[],
  get: (id: string) => db.prepare('SELECT * FROM clinics WHERE id = ?').get(id) as Clinic | undefined,
  upsert: (c: Clinic) =>
    db.prepare(`INSERT INTO clinics VALUES (@id,@name,@base_url,@token,@country_id,@source_id)
      ON CONFLICT(id) DO UPDATE SET name=@name, base_url=@base_url, token=@token, country_id=@country_id, source_id=@source_id`).run(c),
};

export const hash = (s: string) => {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(s, salt, 32).toString('hex')}`;
};
export const checkHash = (s: string, stored: string) => {
  const [salt, h] = stored.split(':');
  return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(s, salt, 32));
};

export const digits = (phone: string) => phone.replace(/\D/g, '').replace(/^8(\d{10})$/, '7$1');
