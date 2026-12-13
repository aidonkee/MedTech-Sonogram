import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { sign, verify } from 'hono/jwt';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { randomInt } from 'node:crypto';
import { db, clinics, hash, checkHash, digits, type Clinic, type Link } from './db.ts';
import { all, call, sourceId } from './mydoc/client.ts';
import { refs } from './mydoc/mappers.ts';
import { env } from './env.ts';
import type { AuthResponse, Me, OtpResponse, Role } from './types.ts';

type User = { id: number; phone: string; name: string | null; password_hash: string | null };
export type AuthEnv = { Variables: { user: User; links: Link[] } };

const phone = z.string().transform(digits).pipe(z.string().regex(/^7\d{10}$/, 'Введите номер в формате +7 XXX XXX XX XX'));
const getUser = (p: string) => db.prepare('SELECT * FROM users WHERE phone = ?').get(p) as User | undefined;
const linksOf = (id: number) => db.prepare('SELECT clinic_id, role, mydoc_id FROM links WHERE user_id = ?').all(id) as Link[];

export const upsertUser = (p: string, name?: string) => {
  db.prepare('INSERT INTO users (phone, name) VALUES (?, ?) ON CONFLICT(phone) DO UPDATE SET name = COALESCE(name, excluded.name)').run(p, name ?? null);
  return getUser(p)!;
};
export const addLink = (userId: number, clinicId: string, role: Role, mydocId: number) =>
  db.prepare('INSERT OR REPLACE INTO links VALUES (?, ?, ?, ?)').run(userId, clinicId, role, mydocId);

/** Пациент = карточка MyDoc с тем же телефоном, врач = сотрудник с этим телефоном в логине. Ищем во всех клиниках, ИИН у MyDoc остаётся главным ключом карточки. */
export async function syncLinks(user: User) {
  for (const clinic of clinics.all()) {
    const found = await all<any>(clinic, '/patients', { phone: user.phone }, 300).catch(() => []);
    const p = found.find((x) => digits(x.phone) === user.phone);
    if (p) {
      addLink(user.id, clinic.id, 'patient', p.id);
      if (!user.name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(p.fio, user.id);
    }
    // Врач: у части подписчиков логин сотрудника в /users — его телефон. Иначе привязка через `npm run doctor:add`.
    const staff = (await all<any>(clinic, '/users', {}, 600).catch(() => [])).find((u) => digits(u.username ?? '') === user.phone);
    if (staff) addLink(user.id, clinic.id, 'doctor', staff.id);
  }
}

export function me(userId: number): Me {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as User;
  const names = new Map(clinics.all().map((c) => [c.id, c.name]));
  return {
    id: u.id, phone: u.phone, name: u.name, hasPassword: !!u.password_hash,
    links: linksOf(u.id).map((l) => ({ clinicId: l.clinic_id, clinicName: names.get(l.clinic_id) ?? l.clinic_id, role: l.role, mydocId: l.mydoc_id })),
  };
}

async function issue(user: User): Promise<AuthResponse> {
  await syncLinks(user);
  const token = await sign({ uid: user.id, phone: user.phone, exp: Math.floor(Date.now() / 1000) + 30 * 86400 }, env.jwtSecret);
  return { token, me: me(user.id) };
}

async function sendWhatsApp(to: string, text: string) {
  if (!env.greenApi) return false;
  const r = await fetch(env.greenApi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: `${to}@c.us`, message: text }) });
  return r.ok;
}

/** Не больше 5 неудачных входов по паролю на номер за 15 минут. */
const fails = new Map<string, { n: number; until: number }>();
const tooMany = (p: string) => (fails.get(p)?.until ?? 0) > Date.now() && fails.get(p)!.n >= 5;
const failed = (p: string) => {
  const f = fails.get(p);
  fails.set(p, f && f.until > Date.now() ? { n: f.n + 1, until: f.until } : { n: 1, until: Date.now() + 15 * 60e3 });
};

export const auth = new Hono()
  .post('/login', zValidator('json', z.object({ phone, password: z.string().min(1) })), async (c) => {
    const { phone, password } = c.req.valid('json');
    if (tooMany(phone)) throw new HTTPException(429, { message: 'Слишком много попыток, попробуйте через 15 минут' });
    const user = getUser(phone);
    if (!user?.password_hash || !checkHash(password, user.password_hash)) {
      failed(phone);
      throw new HTTPException(401, { message: 'Неверный номер или пароль' });
    }
    fails.delete(phone);
    return c.json(await issue(user));
  })
  .post('/otp/request', zValidator('json', z.object({ phone })), async (c) => {
    const { phone } = c.req.valid('json');
    const prev = db.prepare('SELECT expires_at, attempts FROM otp WHERE phone = ?').get(phone) as { expires_at: number; attempts: number } | undefined;
    const alive = prev && prev.expires_at > Date.now();
    if (alive && prev.expires_at - Date.now() > 4.5 * 60e3) throw new HTTPException(429, { message: 'Код уже отправлен, повторить можно через 30 секунд' });
    const code = String(randomInt(100000, 1000000));
    // счётчик попыток не сбрасывается новым кодом, пока не истёк прежний — перебор невозможен
    db.prepare('INSERT OR REPLACE INTO otp VALUES (?, ?, ?, ?)').run(phone, hash(code), Date.now() + 5 * 60e3, alive ? prev.attempts : 0);
    const sent = await sendWhatsApp(phone, `MyDoc: код для входа ${code}. Никому его не сообщайте.`).catch(() => false);
    if (!sent && !env.demo) throw new HTTPException(503, { message: 'Не удалось отправить код в WhatsApp' });
    return c.json<OtpResponse>(sent ? { sent: true } : { sent: true, demoCode: code });
  })
  .post('/otp/verify', zValidator('json', z.object({ phone, code: z.string().length(6) })), async (c) => {
    const { phone, code } = c.req.valid('json');
    const row = db.prepare('SELECT * FROM otp WHERE phone = ?').get(phone) as { code_hash: string; expires_at: number; attempts: number } | undefined;
    if (!row || row.expires_at < Date.now() || row.attempts >= 5) throw new HTTPException(401, { message: 'Код устарел, запросите новый' });
    if (!checkHash(code, row.code_hash)) {
      db.prepare('UPDATE otp SET attempts = attempts + 1 WHERE phone = ?').run(phone);
      throw new HTTPException(401, { message: 'Неверный код' });
    }
    db.prepare('DELETE FROM otp WHERE phone = ?').run(phone);
    return c.json(await issue(upsertUser(phone)));
  });

export const requireUser: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
  const payload = token ? await verify(token, env.jwtSecret, 'HS256').catch(() => null) : null;
  const user = payload && (db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid as number) as User | undefined);
  // телефон в токене: если база шлюза пересоздана и id достался другому человеку, старый токен не откроет чужие данные
  if (!user || user.phone !== payload.phone) throw new HTTPException(401, { message: 'Сессия истекла, войдите снова' });
  c.set('user', user);
  c.set('links', linksOf(user.id));
  await next();
};

/** Доступ к клинике в роли: проверяется на сервере для каждого запроса. */
export function access(c: Context<AuthEnv>, role: Role): { clinic: Clinic; id: number } {
  const clinicId = c.req.param('clinicId');
  const link = c.var.links.find((l) => l.clinic_id === clinicId && l.role === role);
  const clinic = link && clinics.get(link.clinic_id);
  if (!link || !clinic) throw new HTTPException(403, { message: 'Нет доступа к этой клинике' });
  return { clinic, id: link.mydoc_id };
}

export const account = new Hono<AuthEnv>()
  .get('/', async (c) => {
    if (c.req.query('refresh')) await syncLinks(c.var.user);
    return c.json(me(c.var.user.id));
  })
  .post('/password', zValidator('json', z.object({ password: z.string().min(6, 'Минимум 6 символов') })), (c) => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash(c.req.valid('json').password), c.var.user.id);
    return c.json({ ok: true });
  })
  // Клиники и филиалы для первой записи, когда карточки ещё нет.
  .get('/clinics', async (c) =>
    c.json(await Promise.all(clinics.all().map(async (cl) => ({ id: cl.id, name: cl.name, branches: (await refs(cl)).branches }))))
  )
  // Новый пациент (ТЗ §2.1, §2.4): ИИН — главный ключ, телефон берём из подтверждённого входа, дубли не создаём.
  .post('/register', zValidator('json', z.object({
    clinicId: z.string(), branchId: z.number(), fio: z.string().trim().min(5, 'Введите ФИО полностью'),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), sex: z.enum(['0', '1']), iin: z.string().regex(/^\d{12}$/, 'ИИН — 12 цифр'),
  })), async (c) => {
    const b = c.req.valid('json'), user = c.var.user;
    const clinic = clinics.get(b.clinicId);
    if (!clinic) throw new HTTPException(404, { message: 'Клиника не найдена' });
    const [same] = await all<any>(clinic, '/patients', { iin: b.iin }, 0);
    if (same && digits(same.phone) !== user.phone)
      throw new HTTPException(409, { message: 'Карта с этим ИИН уже есть в клинике с другим номером. Обратитесь в регистратуру' });
    const id = same?.id ?? (await call<{ id: number }>(clinic, 'POST', '/patients', { body: {
      branch_id: b.branchId, source: await sourceId(clinic), country_id: clinic.country_id, cl_name: b.fio,
      cl_dob: b.dob.split('-').reverse().join('.'), cl_sex: b.sex, cl_phone: user.phone, cl_resident: 1, cl_iin: b.iin,
    } })).Data.id;
    addLink(user.id, clinic.id, 'patient', id);
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(b.fio, user.id);
    return c.json(me(user.id));
  })
  .post('/push-token', zValidator('json', z.object({ token: z.string() })), (c) => {
    db.prepare('INSERT OR REPLACE INTO push_tokens VALUES (?, ?)').run(c.var.user.id, c.req.valid('json').token);
    return c.json({ ok: true });
  });
