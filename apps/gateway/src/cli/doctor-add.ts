// Привязка врача: телефон WhatsApp → user_id в MyDoc (в /users телефона нет, сопоставляет управляющий клиники).
// npm run doctor:add -- <clinic_id> <user_id> <телефон> [пароль]
import { db, digits, hash, clinics } from '../db.ts';
import { addLink, upsertUser } from '../auth.ts';

const [clinicId, userId, phone, password] = process.argv.slice(2);
if (!clinicId || !userId || !phone || !clinics.get(clinicId)) {
  console.error('Использование: npm run doctor:add -- <clinic_id> <user_id> <телефон> [пароль]');
  process.exit(1);
}
const u = upsertUser(digits(phone));
addLink(u.id, clinicId, 'doctor', +userId);
if (password) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash(password), u.id);
console.log(`Врач ${userId} привязан к ${digits(phone)} в ${clinicId}`);
