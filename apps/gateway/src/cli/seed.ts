// Демо-данные: две клиники на встроенном mock MyDoc и тестовые учётки (см. README).
import { clinics, digits, hash, db } from '../db.ts';
import { addLink, upsertUser } from '../auth.ts';
import { MOCK_TOKENS } from '../mock/server.ts';
import { env } from '../env.ts';

export const DEMO_PASSWORD = 'demo1234';

export function seedDemo() {
  const base = `http://127.0.0.1:${env.port}/mock/api`;
  clinics.upsert({ id: 'demo-a', name: 'Клиника «Сауле» (демо)', base_url: base, token: MOCK_TOKENS.a, country_id: 1, source_id: 21 });
  clinics.upsert({ id: 'demo-b', name: 'Медцентр «Север» (демо)', base_url: base, token: MOCK_TOKENS.b, country_id: 1, source_id: 21 });
  const user = (phone: string, name: string) => {
    const u = upsertUser(digits(phone), name);
    if (!u.password_hash) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash(DEMO_PASSWORD), u.id);
    return u;
  };
  user('+7 700 100 00 01', 'Сапарова Айгерим Бекетовна'); // пациент двух клиник (привязки находятся по телефону при входе)
  user('+7 700 100 00 02', 'Нурланов Ерлан Даулетович');
  const akhmetova = user('+7 700 200 00 01', 'Ахметова Динара Сериковна'); // врач УЗИ в обеих клиниках
  addLink(akhmetova.id, 'demo-a', 'doctor', 7);
  addLink(akhmetova.id, 'demo-b', 'doctor', 31);
  const ivanov = user('+7 700 200 00 02', 'Иванов Сергей Петрович'); // терапевт, только клиника А
  addLink(ivanov.id, 'demo-a', 'doctor', 8);
}
